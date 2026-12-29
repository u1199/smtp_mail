#!/usr/bin/env python3
"""Còpies de seguretat privades amb els serveis en marxa, i el pla per recuperar-les. No restaura mai res."""
import datetime
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tarfile
from urllib.parse import quote

CONFIG_PATHS = (
    'etc/nginx', 'etc/letsencrypt', 'etc/proj2-api',
    'etc/systemd/system/proj2-api.service',
    'etc/systemd/system/proj2-haraka.service',
    'etc/systemd/system/proj2-haraka.service.d',
    'etc/systemd/system/proj2-mailpit.service',
    'opt/proj2-lab/haraka/config',
    'opt/proj2-lab/haraka/plugins/auth_clients.js',
    'opt/proj2-lab/haraka/plugins/client_policy.js',
    'opt/proj2-lab/haraka/package.json',
    'opt/proj2-lab/haraka/package-lock.json',
    'var/lib/proj2-deploy/admission-blocked',
)
DATABASES = {
    'clients.db': 'var/lib/proj2-haraka/clients.db',
    'mailpit.db': 'var/lib/proj2-mailpit/mailpit.db',
}
SERVICES = ('proj2-api', 'proj2-haraka', 'proj2-mailpit', 'nginx', 'certbot.timer', 'ssh')


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


# Empremta SHA-256 d'un fitxer.
def digest(filename):
    h = hashlib.sha256()
    with open(filename, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


# Desa un JSON que només pot llegir root.
def private_json(filename, value):
    temp = filename.with_name(filename.name + '.new')
    with open(temp, 'x', encoding='utf-8') as f:
        os.chmod(temp, 0o600)
        json.dump(value, f, indent=2)
        f.flush()
        os.fsync(f.fileno())
    os.replace(temp, filename)


# Copia una base de dades que s'està fent servir i comprova que la còpia és bona.
def sqlite_copy(source, destination):
    uri = 'file:' + quote(source.resolve().as_posix(), safe='/:') + '?mode=ro'
    with closing(sqlite3.connect(uri, uri=True, timeout=10)) as src, closing(sqlite3.connect(destination)) as dst:
        src.backup(dst)
        if dst.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('Invalid SQLite snapshot')
    os.chmod(destination, 0o600)


# Copia la configuració i les bases de dades a la carpeta 'output'.
def create_snapshot(output, root=Path('/'), services=True):
    output, root = Path(output), Path(root)
    output.mkdir(parents=True, mode=0o700, exist_ok=True)
    if any(output.iterdir()):
        raise RuntimeError('Backup destination must be empty')
    os.chmod(output, 0o700)
    present, missing = [], []
    archive = output / 'config.tar.gz'
    # El fitxer és privat abans que tar hi escrigui res.
    with open(archive, 'xb') as raw:
        os.chmod(archive, 0o600)
        with tarfile.open(fileobj=raw, mode='w:gz', dereference=False) as tar:
            for name in CONFIG_PATHS:
                src = root / name
                if src.exists() or src.is_symlink():
                    tar.add(src, arcname=name)
                    present.append(name)
                else:
                    missing.append(name)
    copied = []
    for name, relative in DATABASES.items():
        source = root / relative
        if source.exists():
            sqlite_copy(source, output / name)
            copied.append(name)
        elif name == 'clients.db':
            raise RuntimeError('Clients database missing')
    link = root / 'opt/proj2-api/current'
    permissions = {}
    for name in ('var/lib/proj2-haraka', *DATABASES.values()):
        target = root / name
        if target.exists():
            st = target.stat()
            permissions[name] = {'mode': oct(st.st_mode & 0o7777), 'uid': st.st_uid, 'gid': st.st_gid}
    states = {}
    if services:
        for service in SERVICES:
            states[service] = {}
            for action in ('is-active', 'is-enabled'):
                p = subprocess.run(['systemctl', action, service], capture_output=True, text=True, timeout=10)
                states[service][action] = p.stdout.strip()
    manifest = {
        'format': 1, 'created_utc': utc_now(), 'present': present, 'missing': missing,
        'databases': copied, 'permissions': permissions, 'services': states,
        'previous_release': os.readlink(link) if link.is_symlink() else None,
        'sha256': {name: digest(output / name) for name in ('config.tar.gz', *copied)},
        'queue': 'Not modified by deploy; active queue is not a point-in-time backup.',
    }
    private_json(output / 'manifest.json', manifest)
    verify_snapshot(output)
    checkpoint(output, 'backup', 'verified')
    return manifest


# Comprova que la còpia és sencera i no ha canviat.
def verify_snapshot(output):
    output = Path(output)
    manifest = json.loads((output / 'manifest.json').read_text(encoding='utf-8'))
    if manifest.get('format') != 1 or 'clients.db' not in manifest['databases']:
        raise RuntimeError('Incomplete backup')
    for name, expected in manifest['sha256'].items():
        if Path(name).name != name or digest(output / name) != expected:
            raise RuntimeError('Backup checksum mismatch')
    for name in manifest['databases']:
        uri = 'file:' + quote((output / name).resolve().as_posix(), safe='/:') + '?mode=ro'
        with closing(sqlite3.connect(uri, uri=True)) as db:
            if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                raise RuntimeError('Invalid SQLite snapshot')
    # Llegeix tot el fitxer comprimit, sense extreure'l, per veure si està tallat.
    with tarfile.open(output / 'config.tar.gz', 'r:gz') as tar:
        for member in tar:
            if member.name.startswith('/') or '..' in Path(member.name).parts:
                raise RuntimeError('Unsafe archive path')
            if member.isfile():
                with tar.extractfile(member) as f:
                    while f.read(1024 * 1024):
                        pass
    return manifest


# Apunta en quina fase va el desplegament.
def checkpoint(output, phase, status):
    output = Path(output)
    target = output / 'state.json'
    history = json.loads(target.read_text(encoding='utf-8')) if target.exists() else []
    history.append({'time': utc_now(), 'phase': phase, 'status': status})
    private_json(target, history)


# Escriu els passos per recuperar-se d'un desplegament fallit.
def recovery_plan(output):
    manifest = verify_snapshot(output)
    state = Path(output) / 'state.json'
    history = json.loads(state.read_text(encoding='utf-8')) if state.exists() else []
    print('Verified private snapshot. Last checkpoint:', history[-1]['phase'] if history else 'backup')
    print('Previous API release:', manifest['previous_release'] or 'none (first install)')
    print('1. Keep a second SSH session open; inspect service state before any restore.')
    print('2. Keep admission-blocked and both API/Haraka stopped. Do not start old/new mixed versions.')
    print('3. Prefer roll-forward: repair matching API/plugins/runtime, retain schema 2 and all live usage. Previous runtime path is in previous-smtp-runtime.')
    print('4. Restore only affected nginx files, validate nginx -t, then reload if appropriate.')
    print('5. Reconcile renewal/webroot/hooks; keep the scoped hook and certificates already issued.')
    print('6. Additive SQLite migration can remain. Do not overwrite live DB, credentials, queue or Mailpit.')
    print('7. Validate plugin equality, runtime and both service UID checks before reopening together; clear incomplete only after health checks. Never restore the old permissive plugin as a shortcut.')


if __name__ == '__main__':
    try:
        if len(sys.argv) < 3 or sys.argv[1] not in ('create', 'verify', 'mark', 'plan'):
            raise ValueError('Usage')
        command, output = sys.argv[1:3]
        if command == 'create' and hasattr(os, 'geteuid') and os.geteuid() != 0:
            raise PermissionError('Root required for system snapshot')
        if command == 'create':
            create_snapshot(output)
            print('Private snapshot created and verified (configuration and online SQLite copies).')
        elif command == 'verify':
            verify_snapshot(output)
            print('Snapshot checksums, archive and SQLite integrity: OK.')
        elif command == 'mark':
            if len(sys.argv) != 5:
                raise ValueError('Usage')
            checkpoint(output, sys.argv[3], sys.argv[4])
        else:
            recovery_plan(output)
    except Exception:
        # L'error pot contenir rutes privades o dades: no s'ensenya.
        print('Snapshot operation failed; inspect private files locally. No live restore performed.', file=sys.stderr)
        sys.exit(1)
