#!/bin/bash
# Only disposable GitHub-hosted Linux runners. Never run this on the cloud.
set -Eeuo pipefail
umask 0077
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && $EUID -eq 0 ]] || { echo 'Disposable GitHub-hosted runner required.' >&2; exit 1; }
cd "$(dirname "$0")/../.."
source deploy/activation.sh
node_bin=$(command -v node)
sandbox=$(mktemp -d /opt/proj2-policy-rehearsal.XXXXXX)
chmod 0755 "$sandbox"
state_dir=$sandbox/private
unit_dir=/etc/systemd/system
api_unit=proj2-rehearsal-api
smtp_unit=proj2-rehearsal-smtp
export state_dir unit_dir api_unit smtp_unit
export DB_PATH=$sandbox/data/clients.db
release=$sandbox/release
worker_pid=
cleanup() {
  set +e
  [[ -z "$worker_pid" ]] || { kill -TERM "$worker_pid"; wait "$worker_pid"; }
  systemctl stop "$api_unit" "$smtp_unit"
  rm -f "$unit_dir/$api_unit.service" "$unit_dir/$smtp_unit.service"
  rm -f "$unit_dir/$api_unit.service.d/admission.conf" "$unit_dir/$smtp_unit.service.d/admission.conf"
  rmdir "$unit_dir/$api_unit.service.d" "$unit_dir/$smtp_unit.service.d"
  systemctl daemon-reload
  # sandbox is mktemp's fixed-prefix absolute directory; no live data paths.
  [[ "$sandbox" == /opt/proj2-policy-rehearsal.* ]] && rm -rf -- "$sandbox"
}
trap cleanup EXIT
getent group proj2-data >/dev/null || groupadd --system proj2-data
getent group proj2-haraka >/dev/null || groupadd --system proj2-haraka
id proj2-api >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin --gid proj2-data proj2-api
id proj2-haraka >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin --gid proj2-haraka --groups proj2-data proj2-haraka
mkdir -p "$release/app" "$release/base-haraka/plugins" "$sandbox/data"
cp app/db.js deploy/check-policy.js "$release/app/"
cp base-haraka/plugins/client_policy.js "$release/base-haraka/plugins/"
chmod -R a+rX "$release"
chown proj2-haraka:proj2-data "$sandbox/data"
chmod 2770 "$sandbox/data"
# Seed schema 1 with synthetic legacy client, credentials, relation and usage.
"$node_bin" - "$release" <<'JS'
const {openDb,migrate}=require(process.argv[2]+'/app/db');
(async()=>{ await migrate(); const db=openDb();
db.exec(`DROP TABLE smtp_admissions; DELETE FROM api_schema WHERE version=2;
INSERT INTO clients(usuari,hash,api_key_hash,authorized_from) VALUES('legacy','synthetic-smtp','synthetic-api','legacy@example.test');
INSERT INTO api_usage VALUES('legacy','2026-12-27',42);
INSERT INTO smtp_internal VALUES('internal','synthetic-internal',1);
CREATE TABLE related(user TEXT REFERENCES clients(usuari)); INSERT INTO related VALUES('legacy');`); db.close(); })().catch(()=>process.exit(1));
JS
chown proj2-haraka:proj2-data "$DB_PATH"; chmod 0660 "$DB_PATH"
printf '1\n' > "$sandbox/version"
chmod 0644 "$sandbox/version"
cat > "$sandbox/service.js" <<'JS'
const {readFileSync}=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const version=readFileSync(process.env.VERSION_FILE,'utf8').trim();
const db=new DatabaseSync(process.env.DB_PATH);
if(version==='2' && db.prepare('SELECT max(version) v FROM api_schema').get().v!==2) throw Error('Incompatible schema');
const timer=setInterval(()=>{},1000);
process.on('SIGTERM',()=>{ clearInterval(timer);db.close();process.exit(0); });
JS
chmod 0644 "$sandbox/service.js"
for unit in "$api_unit" "$smtp_unit"; do
  user=proj2-api; service_group=proj2-data
  if [[ "$unit" == "$smtp_unit" ]]; then user=proj2-haraka; service_group=proj2-haraka; fi
  cat > "$unit_dir/$unit.service" <<UNIT
[Unit]
Description=Synthetic policy deployment rehearsal (no listener or egress)
[Service]
User=$user
Group=$service_group
SupplementaryGroups=proj2-data
UMask=0007
Environment=DB_PATH=$DB_PATH
Environment=VERSION_FILE=$sandbox/version
ExecStart=$node_bin $sandbox/service.js
KillMode=control-group
Restart=no
UNIT
done
systemctl daemon-reload
systemctl start "$smtp_unit" "$api_unit"
systemctl is-active --quiet "$smtp_unit"; systemctl is-active --quiet "$api_unit"
admission_begin
# Real manager evaluates the private marker, even though service UIDs cannot read it.
for unit in "$smtp_unit" "$api_unit"; do
  systemctl start "$unit"
  ! systemctl is-active --quiet "$unit"
done
# Exercise the immutable SMTP runtime and symlink switch used by deploy.sh.
mkdir -p "$release/smtp-runtime" "$sandbox/live/node_modules"
printf 'previous runtime retained\n' > "$sandbox/live/node_modules/preserved"
install -m 0644 base-haraka/package.json base-haraka/package-lock.json "$release/smtp-runtime/"
chown -R proj2-haraka:proj2-haraka "$release/smtp-runtime"
runuser -u proj2-haraka -- env npm_config_cache="$sandbox/data/npm-cache" npm ci --prefix "$release/smtp-runtime" --omit=dev --ignore-scripts --no-audit --no-fund
chown -R root:root "$release/smtp-runtime"; chmod -R a+rX "$release/smtp-runtime"
mv "$sandbox/live/node_modules" "$sandbox/live/node_modules.pre-test"
ln -s "$release/smtp-runtime/node_modules" "$sandbox/live/node_modules"
[[ -f "$sandbox/live/node_modules.pre-test/preserved" ]]
"$node_bin" - "$sandbox/live/node_modules" <<'JS'
const assert=require('node:assert/strict'),base=process.argv[2];
assert.equal(require(base+'/Haraka/package.json').version,'3.4.4');
assert.equal(require(base+'/node-gyp/package.json').version,'13.2.0');
assert.equal(require(base+'/tar/package.json').version,'8.0.2');
JS
"$node_bin" "$sandbox/live/node_modules/Haraka/bin/haraka" --version
"$node_bin" - "$release" <<'JS'
require(process.argv[2]+'/app/db').migrate().catch(()=>process.exit(1));
JS
"$node_bin" - "$release" <<'JS'
const assert=require('node:assert/strict'),{openDb}=require(process.argv[2]+'/app/db');const db=openDb();
assert.equal(db.prepare('SELECT max(version) v FROM api_schema').get().v,2);
assert.equal(db.prepare('SELECT count FROM api_usage').get().count,42);
assert.equal(db.prepare('SELECT hash FROM clients').get().hash,'synthetic-smtp');
assert.equal(db.prepare('SELECT api_key_hash FROM clients').get().api_key_hash,'synthetic-api');
assert.equal(db.prepare('SELECT hash FROM smtp_internal').get().hash,'synthetic-internal');
assert.equal(db.prepare('SELECT count(*) n FROM related').get().n,1);db.close();
JS
chown proj2-haraka:proj2-data "$DB_PATH"; chmod 0660 "$DB_PATH"
for user in proj2-api proj2-haraka; do
  runuser -u "$user" -- "$node_bin" "$release/app/check-policy.js" "$release" "$DB_PATH"
done
# WAL/SHM are created by EACH real service UID with the deployed umask. Keep one
# connection open while the other UID checks/updates; no pre-chmod of new files.
cat > "$sandbox/wal.js" <<'JS'
const fs=require('node:fs'),{DatabaseSync}=require('node:sqlite');process.umask(0o007);
const db=new DatabaseSync(process.env.DB_PATH);
db.exec('PRAGMA journal_mode=WAL; UPDATE api_usage SET count=count+1');
console.log('WAL ready');
process.on('SIGTERM',()=>{db.close();process.exit(0);}); setInterval(()=>{},1000);
JS
chmod 0644 "$sandbox/wal.js"
for creator in proj2-haraka proj2-api; do
  other=proj2-api; [[ "$creator" != proj2-api ]] || other=proj2-haraka
  runuser -u "$creator" -- "$node_bin" "$sandbox/wal.js" > "$sandbox/wal-ready" &
  worker_pid=$!
  for i in {1..100}; do grep -q 'WAL ready' "$sandbox/wal-ready" && break; sleep .05; done
  grep -q 'WAL ready' "$sandbox/wal-ready"
  for file in "$DB_PATH-wal" "$DB_PATH-shm"; do
    [[ $(stat -c %a "$file") == 660 ]]
    [[ $(stat -c %G "$file") == proj2-data ]]
  done
  runuser -u "$other" -- "$node_bin" "$release/app/check-policy.js" "$release" "$DB_PATH"
  runuser -u "$other" -- "$node_bin" -e 'const {DatabaseSync}=require("node:sqlite");const db=new DatabaseSync(process.env.DB_PATH);db.exec("UPDATE api_usage SET count=count+1");db.close()'
  kill -TERM "$worker_pid"; wait "$worker_pid" || [[ $? == 143 ]]; worker_pid=
done
# Model failure AFTER migration/runtime installation and after reopening: new
# admissions/usage must survive. Inject ERR using the actual deployment trap.
printf '2\n' > "$sandbox/version"
admission_open
systemctl is-active --quiet "$smtp_unit"; systemctl is-active --quiet "$api_unit"
"$node_bin" -e 'const {DatabaseSync}=require("node:sqlite");const db=new DatabaseSync(process.env.DB_PATH);db.exec("UPDATE api_usage SET count=count+1");db.close()'
mkdir -p "$sandbox/backup"; printf '{}\n' > "$sandbox/backup/manifest.json"
set +e
bash -c 'set -Eeuo pipefail; source deploy/activation.sh; source deploy/failure.sh;
python=python3; snapshot_tool=deploy/snapshot.py; backup=$1; phase=synthetic-post-activation; mutations_started=1; admission_managed=1;
trap '\''deployment_failed $?'\'' ERR; false' rehearsal "$sandbox/backup"
result=$?
set -e
[[ "$result" == 1 && -f "$state_dir/incomplete" && -f "$state_dir/admission-blocked" ]]
for unit in "$smtp_unit" "$api_unit"; do
  ! systemctl is-active --quiet "$unit"
  systemctl start "$unit"; ! systemctl is-active --quiet "$unit"
done
# Recovery = roll forward with same coherent files; never copy a DB backup back.
for user in proj2-api proj2-haraka; do
  runuser -u "$user" -- "$node_bin" "$release/app/check-policy.js" "$release" "$DB_PATH"
done
admission_open
"$node_bin" - "$release" <<'JS'
const assert=require('node:assert/strict'),{openDb}=require(process.argv[2]+'/app/db');const db=openDb();
assert.equal(db.prepare('SELECT count FROM api_usage').get().count,47);
assert.equal(db.prepare('SELECT hash FROM clients').get().hash,'synthetic-smtp');
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');db.close();
JS
rm "$state_dir/incomplete"
echo 'PASS: Linux schema 1->2, credentials/relations/usage preserved, both UIDs DELETE/WAL/SHM, persistent gate, failure trap and roll-forward recovery without data restore.'
