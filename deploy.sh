#!/bin/bash
# Actualitza el servidor (Haraka, web i nginx) amb el codi d'aquesta carpeta.
#   bash deploy.sh --check   mira si es pot desplegar i què canviaria de la configuració. No toca res.
#   bash deploy.sh --apply   desplega.
#
# Passos de --apply:
#   1. Comprova el servidor i fa una còpia de seguretat.
#   2. Atura l'API i Haraka, i prepara la versió nova en una carpeta a part.
#   3. Actualitza la base de dades, els plugins i la configuració de Haraka, i ho comprova.
#   4. Engega Haraka i l'API, i posa a punt nginx i els certificats.
#   5. Comprova que la web respon i que els certificats es podran renovar.
# No toca els clients, les contrasenyes, les claus DKIM ni la cua de correus.
# En acabar surt un resum de tots els passos: OK, AVÍS o ERROR.
# Si un pas falla, s'atura, deixa els serveis tancats i guarda en quina fase ha fallat.
set -Eeuo pipefail
cd "$(dirname "$0")"
source deploy/certificate.sh  # cert_covers: un certificat serveix per a aquest domini?
source deploy/failure.sh      # checkpoint, resum i deployment_failed: apuntar els passos i què fer si un falla
source deploy/activation.sh   # admission_begin i admission_open: tancar i obrir els serveis
mode=${1:-}
[[ "$mode" == --check || "$mode" == --apply ]] || { echo 'Ús: deploy.sh --check | --apply' >&2; exit 1; }
[[ $EUID -eq 0 ]] || { echo 'Cal ser root.' >&2; exit 1; }

haraka=/opt/proj2-lab/haraka
data=/var/lib/proj2-haraka
db=$data/clients.db
# queue_dir no hi és expressament: si canviés, els correus que esperen a la cua vella es quedarien sense enviar.
config_files=(connection.ini dkim.ini host_list log.ini me plugins relay_acl_allow smtp.ini smtp_forward.ini)

# ---------- comprovacions (només llegeixen) ----------

# comprova TEXT ORDRE: executa l'ordre i diu si ha anat bé. No s'atura al primer error, per ensenyar-los tots.
errors=0
comprova() {
  local text=$1
  shift
  if "$@"; then echo "OK     $text"; else echo "ERROR  $text"; errors=1; fi
}
node_ok() { node -e 'const [a,b]=process.versions.node.split(".").map(Number); if (a<22 || (a===22 && b<16)) process.exit(1)'; }
haraka_installat() { [[ -f "$db" && -f "$haraka/plugins/auth_clients.js" ]]; }
espai_ok() { python3 -c 'import shutil,sys; sys.exit(any(shutil.disk_usage(p).free < 2*1024**3 for p in ("/var/backups", "/opt", "/var/lib")))'; }
# La base de dades està sencera, cap client actiu no té el remitent buit i ningú no fa servir el nom reservat.
clients_ok() {
  python3 - "$db" <<'PY'
import sqlite3, sys
c = sqlite3.connect('file:' + sys.argv[1] + '?mode=ro', uri=True)
sencera = c.execute('PRAGMA quick_check').fetchone()[0] == 'ok'
dolents = c.execute("""SELECT count(*) FROM clients WHERE usuari='proj2-admission'
    OR (active=1 AND (authorized_from IS NULL OR trim(authorized_from)=''))""").fetchone()[0]
sys.exit(not sencera or dolents > 0)
PY
}
# Si l'últim desplegament va quedar a mitges, cal revisar-lo abans.
res_a_mitges() { [[ ! -e /var/lib/proj2-deploy/incomplete && ! -e /var/lib/proj2-deploy/admission-blocked ]]; }
# Mailpit i l'API (ports 1025, 8025 i 3000) només s'han de poder obrir des del mateix servidor.
ports_tancats() { ss -H -ltn | awk '$4 ~ /:(1025|8025|3000)$/ && $4 !~ /^127\.0\.0\.1:/ {bad=1} END{exit bad}'; }

comprova 'Node 22.16 o més nou' node_ok
comprova 'Haraka instal·lat, amb la base de dades' haraka_installat
comprova 'Haraka en marxa' systemctl is-active --quiet proj2-haraka
comprova 'Certificat de correu.laremesa.es vàlid' cert_covers /etc/letsencrypt/live/correu.laremesa.es/fullchain.pem correu.laremesa.es
comprova 'Almenys 2 GB lliures al disc' espai_ok
comprova 'Base de dades sencera i clients ben configurats' clients_ok
comprova 'Cap desplegament a mitges' res_a_mitges
comprova 'Ports interns tancats a Internet' ports_tancats
if [[ $errors == 1 ]]; then echo 'ERROR: el servidor no està a punt. No s’ha tocat res.'; exit 1; fi

if [[ "$mode" == --check ]]; then
  # Ensenya què canviaria de la configuració de Haraka.
  for f in "${config_files[@]}"; do
    diff -uN "$haraka/config/$f" "base-haraka/config/$f" || echo "Canviarà la configuració de Haraka: $f"
  done
  echo 'OK: el servidor està a punt.'
  exit 0
fi

# ---------- preparació i còpia de seguretat ----------

# Evita dos desplegaments alhora.
exec 9>/run/lock/proj2-api-deploy.lock
flock -n 9 || { echo 'ERROR: ja hi ha un altre desplegament en marxa.' >&2; exit 1; }
umask 0077 # el que es crea a partir d'ara només ho pot llegir root
stamp=$(date -u +%Y%m%dT%H%M%SZ)-$$
backup=/var/backups/proj2-api/$stamp
mkdir -p "$backup"
chmod 0700 /var/backups/proj2-api "$backup"
phase=backup
pas='Còpia de seguretat'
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
checkpoint renewal-hook 'Renovació automàtica del certificat del correu'
install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -m 0750 deploy/renew-haraka.sh /etc/letsencrypt/renewal-hooks/deploy/haraka.sh
checkpoint packages 'Programes necessaris (nginx i Certbot)'
apt-get update -qq
apt-get install -y nginx certbot python3-certbot-nginx

# ---------- atura l'API i Haraka ----------

checkpoint admission-quiesce 'Web i Haraka aturats'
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

checkpoint release-and-permissions 'Versió nova preparada'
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

checkpoint schema-and-internal-credential 'Base de dades actualitzada'
node - "$release/app/db.js" "$db" "$backup/schema" <<'JS'
require(process.argv[2]).migrate(process.argv[3], process.argv[4]).catch(() => { console.error('Schema migration failed.'); process.exitCode=1; });
JS
mkdir -p /etc/proj2-api
chmod 0700 /etc/proj2-api
node "$release/app/provision-internal.js"

# ---------- activa la versió nova, amb els serveis aturats ----------

checkpoint smtp-activation 'Plugins i configuració de Haraka'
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

checkpoint coordinated-policy-check 'Tot comprovat abans d’obrir'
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

checkpoint api-activation 'Web i Haraka engegats'
systemctl enable proj2-api >/dev/null
admission_open
# Espera fins a 20 segons que l'API respongui.
for i in {1..20}; do curl -fsS http://127.0.0.1:3000/api/salut >/dev/null && break; sleep 1; done
curl -fsS http://127.0.0.1:3000/api/salut >/dev/null

# ---------- nginx i HTTPS ----------

checkpoint nginx-http 'nginx'
install -d -m 0755 /var/www/proj2-acme /var/www/proj2-acme/.well-known /var/www/proj2-acme/.well-known/acme-challenge
install -m 0644 deploy/nginx-http.conf /etc/nginx/sites-available/proj2-http
ln -sf /etc/nginx/sites-available/proj2-http /etc/nginx/sites-enabled/proj2-http
nginx -t
systemctl enable nginx >/dev/null
systemctl reload-or-restart nginx
checkpoint certificates 'Certificats HTTPS'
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
checkpoint nginx-https 'HTTPS'
sed "s|CERT_PATH|$cert_path|g" deploy/nginx-https.conf > /etc/nginx/sites-available/proj2-https
chmod 0644 /etc/nginx/sites-available/proj2-https
ln -sf /etc/nginx/sites-available/proj2-https /etc/nginx/sites-enabled/proj2-https
nginx -t
systemctl reload nginx

# ---------- comprovacions finals ----------

checkpoint https-check 'laremesa.es respon'
curl -fsS --resolve laremesa.es:443:127.0.0.1 https://laremesa.es/api/salut >/dev/null

# Assaja la renovació dels certificats, sense canviar-los ni reiniciar Haraka. Depèn de Let's Encrypt, que de vegades falla:
# ho prova dos cops i, si no pot, només avisa. La web i el correu continuen oberts.
checkpoint renewal-validation 'Assaig de renovació dels certificats'
systemctl enable --now certbot.timer >/dev/null
assaja_renovacio() { certbot renew --dry-run --no-random-sleep-on-renew --cert-name "$1" --no-directory-hooks; }
for nom in $(printf '%s\n' correu.laremesa.es "$(basename "$cert_path")" | sort -u); do
  if ! assaja_renovacio "$nom" && ! { sleep 60; assaja_renovacio "$nom"; }; then avis "No s'ha pogut assajar la renovació de $nom"; fi
done

# Tot ha anat bé: treu el bloqueig i ho apunta a la còpia.
checkpoint final-check 'Comprovació final'
rm /var/lib/proj2-deploy/incomplete
bash deploy.sh --check
python3 deploy/snapshot.py mark "$backup" complete success
resum OK
echo "OK: desplegat. Còpia de seguretat: $backup"
