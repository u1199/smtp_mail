#!/bin/bash
# Actualitza el servidor (Haraka, web i nginx) amb el codi d'aquesta carpeta.
#   bash deploy.sh --plan    explica els passos. No toca res.
#   bash deploy.sh --check   mira si es pot desplegar i què canviaria de la configuració. No toca res.
#   bash deploy.sh --apply   desplega.
# Si alguna cosa falla, s'atura, deixa els serveis tancats i guarda en quina fase ha fallat.
set -Eeuo pipefail
cd "$(dirname "$0")"
source deploy/certificate.sh  # cert_covers: un certificat serveix per a aquest domini?
source deploy/failure.sh      # checkpoint i deployment_failed
source deploy/activation.sh   # admission_begin i admission_open: tancar i obrir els serveis
mode=${1:---plan}
if [[ "$mode" == --plan ]]; then
  cat <<'PLAN'
Cloud MVP plan (no changes made):
  1. Check Node >=22.16, active Haraka, DB, listeners and certificate.
  2. Verify private online SQLite/config/certificate backups and record checkpoints.
  3. Scope Haraka hook BEFORE package/Certbot operations; install prerequisites.
  4. Persist admission gate and stop API + Haraka; prepare immutable API/SMTP runtime.
  5. Migrate SQLite, install matching plugins/runtime and verify both service UIDs before reopening.
  6. Install Haraka config from base-haraka/config (never queue_dir, keys or certificates).
  7. Start matching Haraka then API; failures gate/stop both. Configure nginx HTTP ACME webroot.
  8. Reuse valid laremesa.es certificate or issue only that web certificate.
  9. Reconfigure SMTP renewal to webroot; scoped deploy hooks; nginx HTTPS reload.
 10. Check local HTTPS/API/listeners and certbot renew --dry-run (no deploy hooks).
Preserves clients, secrets, DKIM, SMTP certificate, queue, Mailpit and its messages.
Requires existing cloud SMTP installation. No bootstrap or firewall removal.
Failure records the last phase and blocks blind re-execution; no live data auto-restore.
PLAN
  exit 0
fi
[[ "$mode" == --check || "$mode" == --apply ]] || { echo 'Usage: deploy.sh --plan|--check|--apply' >&2; exit 1; }
[[ $EUID -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }

haraka=/opt/proj2-lab/haraka
data=/var/lib/proj2-haraka
db=$data/clients.db
# queue_dir no hi és expressament: si canviés, els correus que esperen a la cua vella es quedarien sense enviar.
config_files=(connection.ini dkim.ini host_list log.ini me plugins relay_acl_allow smtp.ini smtp_forward.ini)

# ---------- comprovacions (només llegeixen) ----------

# Node 22.16 o més nou, Haraka en marxa i certificat del correu vàlid.
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if (a<22 || (a===22 && b<16)) process.exit(1)'
systemctl is-active --quiet proj2-haraka
[[ -f "$db" && -f "$haraka/plugins/auth_clients.js" ]]
cert_covers /etc/letsencrypt/live/correu.laremesa.es/fullchain.pem correu.laremesa.es
# Espai al disc, base de dades sencera i cap client actiu sense remitent.
python3 - <<'PY'
import shutil,sqlite3
for path in ('/var/backups', '/opt', '/var/lib/proj2-haraka'):
    if shutil.disk_usage(path).free < 2 * 1024**3:
        raise SystemExit('Insufficient free space (minimum 2 GiB).')
c=sqlite3.connect('file:/var/lib/proj2-haraka/clients.db?mode=ro', uri=True)
try:
    if c.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
        raise SystemExit('Clients DB check failed.')
    missing = c.execute("SELECT count(*) FROM clients WHERE active=1 AND (authorized_from IS NULL OR trim(authorized_from)='')").fetchone()[0]
    collision = c.execute("SELECT count(*) FROM clients WHERE usuari='proj2-admission'").fetchone()[0]
    if missing or collision:
        raise SystemExit('Client policy preflight failed: review explicit senders/reserved identity privately; no clients changed.')
finally:
    c.close()
PY
# Si l'últim desplegament va quedar a mitges, cal revisar-lo abans.
if [[ -e /var/lib/proj2-deploy/incomplete || -e /var/lib/proj2-deploy/admission-blocked ]]; then
  echo 'Previous deployment incomplete. Inspect private checkpoint and recovery plan before continuing.' >&2; exit 1
fi
# Mailpit i l'API (ports 1025, 8025 i 3000) només s'han de poder obrir des del mateix servidor.
if ss -H -ltn | awk '$4 ~ /:(1025|8025|3000)$/ && $4 !~ /^127\.0\.0\.1:/ {bad=1} END{exit !bad}'; then
  echo 'Auxiliary listener is public; stop and review.' >&2; exit 1
fi
# Ensenya què canviaria de la configuració de Haraka.
for f in "${config_files[@]}"; do
  if ! diff -uN "$haraka/config/$f" "base-haraka/config/$f"; then echo "Haraka config will change: $f"; fi
done
if [[ "$mode" == --check ]]; then echo 'Cloud preconditions OK (read-only).'; exit 0; fi

# ---------- preparació i còpia de seguretat ----------

# Evita dos desplegaments alhora.
exec 9>/run/lock/proj2-api-deploy.lock
flock -n 9 || { echo 'Another deployment is running.' >&2; exit 1; }
umask 0077 # el que es crea a partir d'ara només ho pot llegir root
stamp=$(date -u +%Y%m%dT%H%M%SZ)-$$
backup=/var/backups/proj2-api/$stamp
mkdir -p "$backup"
chmod 0700 /var/backups/proj2-api "$backup"
phase=backup
python=python3
snapshot_tool=deploy/snapshot.py
state_dir=/var/lib/proj2-deploy
mutations_started=0
admission_managed=0
# Qualsevol error o Ctrl+C acaba a deployment_failed (deploy/failure.sh).
trap 'deployment_failed $?' ERR
trap 'deployment_failed 130' INT
trap 'deployment_failed 143' TERM
export DB_PATH="$db"
# Còpia de la configuració (SMTP, DKIM i Let's Encrypt) i de les bases de dades de clients i Mailpit.
python3 deploy/snapshot.py create "$backup"
cp -a "$haraka/plugins/auth_clients.js" "$backup/auth_clients.js"
for p in /etc/nginx /etc/letsencrypt/renewal /etc/letsencrypt/renewal-hooks /etc/proj2-api /etc/systemd/system/proj2-api.service /etc/systemd/system/proj2-haraka.service.d; do
  [[ ! -e "$p" ]] || cp -a --parents "$p" "$backup/"
done
readlink /opt/proj2-api/current > "$backup/previous-release" || true
python3 deploy/snapshot.py verify "$backup"

# A partir d'aquí es fan canvis: el fitxer 'incomplete' bloqueja un altre --apply fins que aquest acabi bé.
install -d -m 0700 /var/lib/proj2-deploy
printf '%s\n' "$backup" > /var/lib/proj2-deploy/incomplete
mutations_started=1

# ---------- certificats i paquets ----------

# Què cal fer quan es renova el certificat del correu. Va abans de qualsevol ordre de Certbot,
# i també dels paquets, perquè instal·lar-los pot engegar una renovació.
checkpoint renewal-hook
install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -m 0750 deploy/renew-haraka.sh /etc/letsencrypt/renewal-hooks/deploy/haraka.sh
checkpoint packages
apt-get update -qq
apt-get install -y nginx certbot python3-certbot-nginx

# ---------- atura l'API i Haraka ----------

checkpoint admission-quiesce
# Va abans d'aturar-los: si falla a mig fer, els serveis també es queden tancats.
admission_managed=1
admission_begin

# ---------- prepara la versió nova en una carpeta a part ----------

# L'API i Haraka comparteixen la base de dades: tots dos hi han de poder escriure (-wal i -shm són fitxers de SQLite).
db_permissions() {
  local file
  for file in "$db" "$db-wal" "$db-shm"; do
    if [[ -f "$file" ]]; then
      chown proj2-haraka:proj2-data "$file"
      chmod 0660 "$file"
    fi
  done
}

checkpoint release-and-permissions
getent group proj2-data >/dev/null || groupadd --system proj2-data
id proj2-api >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin --gid proj2-data proj2-api
usermod -a -G proj2-data proj2-haraka
chown proj2-haraka:proj2-data "$data"
chmod 2770 "$data"
db_permissions
release=/opt/proj2-api/releases/$stamp
mkdir -p "$release/app" "$release/base-haraka/plugins"
# Copia només el codi: mai contrasenyes, bases de dades ni node_modules.
install -m 0644 app/*.js app/package.json app/package-lock.json "$release/app/"
cp -r app/public "$release/app/"
install -m 0644 deploy/check-policy.js "$release/app/check-policy.js"
install -m 0644 base-haraka/plugins/*.js "$release/base-haraka/plugins/"
chmod 0755 /opt/proj2-api /opt/proj2-api/releases "$release" "$release/app" "$release/base-haraka" "$release/base-haraka/plugins"
find "$release/app/public" -type d -exec chmod 0755 {} +
find "$release/app/public" -type f -exec chmod 0644 {} +
# Instal·la les dependències de l'API sense permisos de root.
chown -R proj2-api:proj2-data "$release/app"
runuser -u proj2-api -- env npm_config_cache=/tmp/proj2-api-npm npm ci --prefix "$release/app" --omit=dev --ignore-scripts --no-audit --no-fund
# I les de Haraka, també a part: les que s'estan fent servir no es toquen fins més avall.
mkdir -p "$release/smtp-runtime"
install -m 0644 base-haraka/package.json base-haraka/package-lock.json "$release/smtp-runtime/"
chown -R proj2-haraka:proj2-haraka "$release/smtp-runtime"
runuser -u proj2-haraka -- env npm_config_cache=/tmp/proj2-haraka-npm npm ci --prefix "$release/smtp-runtime" --omit=dev --ignore-scripts --no-audit --no-fund
# La versió nova queda com a només de lectura per als serveis.
chown -R root:root "$release"
chmod -R go-w "$release"
chmod -R a+rX "$release"

# ---------- base de dades i contrasenya interna de l'API ----------

checkpoint schema-and-internal-credential
node - "$release/app/db.js" "$db" "$backup/schema" <<'JS'
require(process.argv[2]).migrate(process.argv[3], process.argv[4]).catch(() => { console.error('Schema migration failed.'); process.exitCode=1; });
JS
mkdir -p /etc/proj2-api
chmod 0700 /etc/proj2-api
node "$release/app/provision-internal.js"

# ---------- activa la versió nova, amb els serveis aturats ----------

checkpoint smtp-activation
# Les dependències velles no s'esborren: es guarden com a node_modules.pre-DATA.
mv "$haraka/node_modules" "$haraka/node_modules.pre-$stamp"
printf '%s\n' "$haraka/node_modules.pre-$stamp" > "$backup/previous-smtp-runtime"
ln -s "$release/smtp-runtime/node_modules" "$haraka/node_modules"
install -m 0644 "$release/smtp-runtime/package.json" "$release/smtp-runtime/package-lock.json" "$haraka/"
# Plugins propis i configuració de Haraka. La configuració anterior és a la còpia de seguretat.
for plugin in client_policy.js auth_clients.js; do
  install -o root -g proj2-haraka -m 0640 "base-haraka/plugins/$plugin" "$haraka/plugins/$plugin"
done
for f in "${config_files[@]}"; do
  install -o root -g proj2-haraka -m 0640 "base-haraka/config/$f" "$haraka/config/$f"
done
# Afegeix a Haraka el grup que comparteix la base de dades amb l'API.
mkdir -p /etc/systemd/system/proj2-haraka.service.d
cat > /etc/systemd/system/proj2-haraka.service.d/api-db.conf <<'UNIT'
[Service]
SupplementaryGroups=proj2-data
UMask=0007
# Buit expressament: si no, systemd tornaria a tancar la carpeta (0700) i l'API no hi podria entrar.
StateDirectory=
ReadWritePaths=/var/lib/proj2-haraka
UNIT
chmod 0644 /etc/systemd/system/proj2-haraka.service.d/api-db.conf
install -m 0644 deploy/proj2-api.service /etc/systemd/system/
# 'current' passa a apuntar a la versió nova d'un sol cop.
ln -s "$release" "/opt/proj2-api/current.$stamp"
mv -Tf "/opt/proj2-api/current.$stamp" /opt/proj2-api/current
systemctl daemon-reload

# ---------- comprova-ho tot abans d'obrir ----------

checkpoint coordinated-policy-check
db_permissions # la migració l'ha fet root i pot haver creat fitxers seus
# L'API i Haraka han de tenir els mateixos plugins.
for plugin in client_policy.js auth_clients.js; do
  cmp -s "$release/base-haraka/plugins/$plugin" "$haraka/plugins/$plugin"
done
# Les versions de les dependències han de ser exactament aquestes.
node - "$release/smtp-runtime" <<'JS'
const versions = { Haraka: '3.4.4', tar: '8.0.2', 'node-gyp': '13.2.0' };
for (const [nom, versio] of Object.entries(versions)) {
  if (require(`${process.argv[2]}/node_modules/${nom}/package.json`).version !== versio) process.exit(1);
}
JS
# Cada servei, amb el seu usuari, ha de poder fer servir la base de dades.
for service_user in proj2-api proj2-haraka; do
  runuser -u "$service_user" -- node "$release/app/check-policy.js" "$release" "$db"
done

# ---------- obre els serveis ----------

checkpoint api-activation
systemctl enable proj2-api >/dev/null
admission_open
# Espera fins a 20 segons que l'API respongui.
for i in {1..20}; do curl -fsS http://127.0.0.1:3000/api/salut >/dev/null && break; sleep 1; done
curl -fsS http://127.0.0.1:3000/api/salut >/dev/null

# ---------- nginx i HTTPS ----------

checkpoint nginx-http
install -d -m 0755 /var/www/proj2-acme /var/www/proj2-acme/.well-known /var/www/proj2-acme/.well-known/acme-challenge
install -m 0644 deploy/nginx-http.conf /etc/nginx/sites-available/proj2-http
ln -sf /etc/nginx/sites-available/proj2-http /etc/nginx/sites-enabled/proj2-http
nginx -t
systemctl enable nginx >/dev/null
systemctl reload-or-restart nginx
checkpoint certificates
# Si ja hi ha un certificat vàlid per a laremesa.es, l'aprofita. Si no, en demana un.
cert_path=
for cert in /etc/letsencrypt/live/*/fullchain.pem; do
  if cert_covers "$cert" laremesa.es; then cert_path=$(dirname "$cert"); break; fi
done
if [[ -z "$cert_path" ]]; then
  certbot certonly --webroot -w /var/www/proj2-acme --cert-name laremesa.es -d laremesa.es --non-interactive --agree-tos --register-unsafely-without-email
  cert_path=/etc/letsencrypt/live/laremesa.es
fi
# Les renovacions passen per nginx (webroot), sense haver-lo d'aturar.
for lineage in correu.laremesa.es "$(basename "$cert_path")"; do
  if ! grep -q '^authenticator = webroot$' "/etc/letsencrypt/renewal/$lineage.conf"; then
    certbot reconfigure --cert-name "$lineage" --webroot -w /var/www/proj2-acme --non-interactive --no-directory-hooks
  fi
done
printf '#!/bin/sh\nset -eu\nnginx -t && systemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/proj2-nginx.sh
chmod 0750 /etc/letsencrypt/renewal-hooks/deploy/proj2-nginx.sh
checkpoint nginx-https
sed "s|CERT_PATH|$cert_path|g" deploy/nginx-https.conf > /etc/nginx/sites-available/proj2-https
chmod 0644 /etc/nginx/sites-available/proj2-https
ln -sf /etc/nginx/sites-available/proj2-https /etc/nginx/sites-enabled/proj2-https
nginx -t
systemctl reload nginx

# ---------- comprovacions finals ----------

# Assaja la renovació dels certificats sense reiniciar Haraka. Pot trigar uns minuts: no l'interrompis.
checkpoint renewal-validation
certbot renew --dry-run --cert-name correu.laremesa.es --no-directory-hooks
[[ "$cert_path" == /etc/letsencrypt/live/correu.laremesa.es ]] || certbot renew --dry-run --cert-name "$(basename "$cert_path")" --no-directory-hooks
systemctl enable --now certbot.timer >/dev/null
# La web ha de respondre per HTTPS amb el seu nom.
curl -fsS --resolve laremesa.es:443:127.0.0.1 https://laremesa.es/api/salut >/dev/null
# Tot ha anat bé: treu el bloqueig i ho apunta a la còpia.
rm /var/lib/proj2-deploy/incomplete
bash deploy.sh --check
python3 deploy/snapshot.py mark "$backup" complete success
echo "Cloud MVP deployed. Backup: $backup. Verify public ports and browser separately. No message was sent."
