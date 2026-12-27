#!/bin/bash
# MVP cloud incremental. --plan is read-only; --apply requires an approved window.
set -Eeuo pipefail
cd "$(dirname "$0")"
source deploy/certificate.sh
source deploy/failure.sh
source deploy/activation.sh
mode=${1:---plan}
if [[ "$mode" == --plan ]]; then
  cat <<'PLAN'
Cloud MVP plan (no changes made):
  1. Check Node >=22.16, active Haraka, DB, listeners and certificate.
  2. Verify private online SQLite/config/certificate backups and record checkpoints.
  3. Scope Haraka hook BEFORE package/Certbot operations; install prerequisites.
  4. Persist admission gate and stop API + Haraka; prepare immutable API/SMTP runtime.
  5. Migrate SQLite, install matching plugins/runtime and verify both service UIDs before reopening.
  6. Start matching Haraka then API; failures gate/stop both. Configure nginx HTTP ACME webroot.
  7. Reuse valid laremesa.es certificate or issue only that web certificate.
  8. Reconfigure SMTP renewal to webroot; scoped deploy hooks; nginx HTTPS reload.
  9. Check local HTTPS/API/listeners and certbot renew --dry-run (no deploy hooks).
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
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=16)?0:1)'
systemctl is-active --quiet proj2-haraka
[[ -f "$db" && -f "$haraka/plugins/auth_clients.js" ]]
cert_covers /etc/letsencrypt/live/correu.laremesa.es/fullchain.pem correu.laremesa.es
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
if [[ -e /var/lib/proj2-deploy/incomplete || -e /var/lib/proj2-deploy/admission-blocked ]]; then
  echo 'Previous deployment incomplete. Inspect private checkpoint and recovery plan before continuing.' >&2; exit 1
fi
# Do not publish previously private auxiliary ports accidentally.
if ss -H -ltn | awk '$4 ~ /:(1025|8025|3000)$/ && $4 !~ /^127\.0\.0\.1:/ {bad=1} END{exit !bad}'; then
  echo 'Auxiliary listener is public; stop and review.' >&2; exit 1
fi
if [[ "$mode" == --check ]]; then echo 'Cloud preconditions OK (read-only).'; exit 0; fi
exec 9>/run/lock/proj2-api-deploy.lock
flock -n 9 || { echo 'Another deployment is running.' >&2; exit 1; }
umask 0077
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
trap 'deployment_failed $?' ERR
trap 'deployment_failed 130' INT
trap 'deployment_failed 143' TERM
export DB_PATH="$db"
# Includes SMTP/DKIM/Let's Encrypt config and online clients/Mailpit snapshots.
python3 deploy/snapshot.py create "$backup"
cp -a "$haraka/plugins/auth_clients.js" "$backup/auth_clients.js"
for p in /etc/nginx /etc/letsencrypt/renewal /etc/letsencrypt/renewal-hooks /etc/proj2-api /etc/systemd/system/proj2-api.service /etc/systemd/system/proj2-haraka.service.d; do
  [[ ! -e "$p" ]] || cp -a --parents "$p" "$backup/"
done
readlink /opt/proj2-api/current > "$backup/previous-release" || true
python3 deploy/snapshot.py verify "$backup"
install -d -m 0700 /var/lib/proj2-deploy
printf '%s\n' "$backup" > /var/lib/proj2-deploy/incomplete
mutations_started=1
# This replacement must precede ALL Certbot invocations, including certonly,
# and package operations that could activate a renewal timer.
checkpoint renewal-hook
install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -m 0750 deploy/renew-haraka.sh /etc/letsencrypt/renewal-hooks/deploy/haraka.sh
checkpoint packages
apt-get update -qq
apt-get install -y nginx certbot python3-certbot-nginx
checkpoint admission-quiesce
# Set before entering the barrier: a partial gate installation must also fail closed.
admission_managed=1
admission_begin
checkpoint release-and-permissions
getent group proj2-data >/dev/null || groupadd --system proj2-data
id proj2-api >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin --gid proj2-data proj2-api
usermod -a -G proj2-data proj2-haraka
chown proj2-haraka:proj2-data "$data"
chmod 2770 "$data"
chown proj2-haraka:proj2-data "$db"
chmod 0660 "$db"
for p in "$db-wal" "$db-shm"; do [[ ! -f "$p" ]] || { chown proj2-haraka:proj2-data "$p"; chmod 0660 "$p"; }; done
release=/opt/proj2-api/releases/$stamp
mkdir -p "$release/app" "$release/base-haraka/plugins"
# Copy only source and locked manifest, never local env, databases or node_modules.
install -m 0644 app/*.js app/package.json app/package-lock.json "$release/app/"
cp -r app/public "$release/app/"
install -m 0644 deploy/check-policy.js "$release/app/check-policy.js"
install -m 0644 base-haraka/plugins/alta_client.js base-haraka/plugins/auth_clients.js "$release/base-haraka/plugins/"
install -m 0644 base-haraka/plugins/client_policy.js "$release/base-haraka/plugins/"
chmod 0755 /opt/proj2-api /opt/proj2-api/releases "$release" "$release/app" "$release/base-haraka" "$release/base-haraka/plugins"
find "$release/app/public" -type d -exec chmod 0755 {} +
find "$release/app/public" -type f -exec chmod 0644 {} +
# npm runs without root privileges, even though lifecycle scripts are disabled.
chown -R proj2-api:proj2-data "$release/app"
runuser -u proj2-api -- env npm_config_cache=/tmp/proj2-api-npm npm ci --prefix "$release/app" --omit=dev --ignore-scripts --no-audit --no-fund
# Stage the locked SMTP runtime without touching the old node_modules/config/queue.
# Only node-gyp/tar change; Haraka remains 3.4.4. Keep old runtime for recovery.
mkdir -p "$release/smtp-runtime"
install -m 0644 base-haraka/package.json base-haraka/package-lock.json "$release/smtp-runtime/"
chown -R proj2-haraka:proj2-haraka "$release/smtp-runtime"
runuser -u proj2-haraka -- env npm_config_cache=/tmp/proj2-haraka-npm npm ci --prefix "$release/smtp-runtime" --omit=dev --ignore-scripts --no-audit --no-fund
chown -R root:root "$release"
chmod -R go-w "$release"
chmod -R a+rX "$release"
checkpoint schema-and-internal-credential
node - "$release/app/db.js" "$db" "$backup/schema" <<'JS'
require(process.argv[2]).migrate(process.argv[3], process.argv[4]).catch(() => { console.error('Schema migration failed.'); process.exitCode=1; });
JS
mkdir -p /etc/proj2-api
chmod 0700 /etc/proj2-api
node "$release/app/provision-internal.js"
checkpoint smtp-activation
# Switch only while both admission services are stopped. Never remove the old tree.
mv "$haraka/node_modules" "$haraka/node_modules.pre-$stamp"
printf '%s\n' "$haraka/node_modules.pre-$stamp" > "$backup/previous-smtp-runtime"
ln -s "$release/smtp-runtime/node_modules" "$haraka/node_modules"
install -m 0644 "$release/smtp-runtime/package.json" "$release/smtp-runtime/package-lock.json" "$haraka/"
if ! cmp -s base-haraka/plugins/client_policy.js "$haraka/plugins/client_policy.js"; then
  install -o root -g proj2-haraka -m 0640 base-haraka/plugins/client_policy.js "$haraka/plugins/client_policy.js"
fi
if ! cmp -s base-haraka/plugins/auth_clients.js "$haraka/plugins/auth_clients.js"; then
  install -o root -g proj2-haraka -m 0640 base-haraka/plugins/auth_clients.js "$haraka/plugins/auth_clients.js"
fi
mkdir -p /etc/systemd/system/proj2-haraka.service.d
cat > "$backup/api-db.conf.new" <<'UNIT'
[Service]
SupplementaryGroups=proj2-data
UMask=0007
# deploy.sh manages this existing directory. Avoid systemd resetting its mode to
# the original StateDirectoryMode=0700 and removing API traversal on SMTP restart.
StateDirectory=
ReadWritePaths=/var/lib/proj2-haraka
UNIT
if ! cmp -s "$backup/api-db.conf.new" /etc/systemd/system/proj2-haraka.service.d/api-db.conf; then
  install -m 0644 "$backup/api-db.conf.new" /etc/systemd/system/proj2-haraka.service.d/api-db.conf
fi
install -m 0644 deploy/proj2-api.service /etc/systemd/system/
# Unique staging link: a leftover link from a failed attempt cannot block retry.
ln -s "$release" "/opt/proj2-api/current.$stamp"
mv -Tf "/opt/proj2-api/current.$stamp" /opt/proj2-api/current
systemctl daemon-reload
checkpoint coordinated-policy-check
# Migration/root work may have created journals: normalize before checking service UIDs.
chown proj2-haraka:proj2-data "$db"
chmod 0660 "$db"
for p in "$db-wal" "$db-shm"; do [[ ! -f "$p" ]] || { chown proj2-haraka:proj2-data "$p"; chmod 0660 "$p"; }; done
cmp -s "$release/base-haraka/plugins/auth_clients.js" "$haraka/plugins/auth_clients.js"
cmp -s "$release/base-haraka/plugins/client_policy.js" "$haraka/plugins/client_policy.js"
node - "$release/smtp-runtime" <<'JS'
const base=process.argv[2];
if(require(base+'/node_modules/Haraka/package.json').version!=='3.4.4' || require(base+'/node_modules/tar/package.json').version!=='8.0.2' || require(base+'/node_modules/node-gyp/package.json').version!=='13.2.0') process.exit(1);
JS
for service_user in proj2-api proj2-haraka; do
  runuser -u "$service_user" -- node "$release/app/check-policy.js" "$release" "$db"
done
checkpoint api-activation
systemctl enable proj2-api >/dev/null
admission_open
for i in {1..20}; do curl -fsS http://127.0.0.1:3000/api/salut >/dev/null && break; sleep 1; done
curl -fsS http://127.0.0.1:3000/api/salut >/dev/null
checkpoint nginx-http
install -d -m 0755 /var/www/proj2-acme /var/www/proj2-acme/.well-known /var/www/proj2-acme/.well-known/acme-challenge
install -m 0644 deploy/nginx-http.conf /etc/nginx/sites-available/proj2-http
ln -sf /etc/nginx/sites-available/proj2-http /etc/nginx/sites-enabled/proj2-http
nginx -t
systemctl enable nginx >/dev/null
systemctl reload-or-restart nginx
checkpoint certificates
# Reuse any existing valid lineage covering the web name; never alter SMTP SANs.
cert_path=
for cert in /etc/letsencrypt/live/*/fullchain.pem; do
  if cert_covers "$cert" laremesa.es; then cert_path=$(dirname "$cert"); break; fi
done
if [[ -z "$cert_path" ]]; then
  certbot certonly --webroot -w /var/www/proj2-acme --cert-name laremesa.es -d laremesa.es --non-interactive --agree-tos --register-unsafely-without-email
  cert_path=/etc/letsencrypt/live/laremesa.es
fi
# Certbot 2.9 supports reconfigure and validates with staging before saving options.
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
# No --run-deploy-hooks: staging must not restart Haraka.
checkpoint renewal-validation
certbot renew --dry-run --cert-name correu.laremesa.es --no-directory-hooks
[[ "$cert_path" == /etc/letsencrypt/live/correu.laremesa.es ]] || certbot renew --dry-run --cert-name "$(basename "$cert_path")" --no-directory-hooks
systemctl enable --now certbot.timer >/dev/null
curl -fsS --resolve laremesa.es:443:127.0.0.1 https://laremesa.es/api/salut >/dev/null
rm /var/lib/proj2-deploy/incomplete
bash deploy.sh --check
python3 deploy/snapshot.py mark "$backup" complete success
echo "Cloud MVP deployed. Backup: $backup. Verify public ports and browser separately. No message was sent."
