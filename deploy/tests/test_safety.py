"""Proves del desplegament: què passa si falla, en quin ordre fa els passos i si la còpia de seguretat serveix."""
import importlib.util
from contextlib import closing
import json
import re
from pathlib import Path
import sqlite3
import tempfile
import subprocess
import sys
import os
import unittest

BASE = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('snapshot', BASE / 'deploy/snapshot.py')
snapshot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(snapshot)


class DeploymentSafety(unittest.TestCase):
    # Si falla o es talla, apunta la fase i deixa el fitxer que bloqueja un altre desplegament.
    def test_failure_and_signal_record_phase_and_restore_incomplete_guard(self):
        bash = os.environ.get('BASH_PATH', 'C:/Program Files/Git/bin/bash.exe' if os.name == 'nt' else 'bash')
        script = '''set -Eeuo pipefail
source "$1"
python=$2; snapshot_tool=$3; backup=$4; state_dir=$5
phase=api-activation; mutations_started=1
trap 'deployment_failed $?' ERR
trap 'deployment_failed 143' TERM
if [[ "$6" == signal ]]; then kill -TERM $$; else false; fi
'''
        for scenario, expected in (('error', 1), ('signal', 143)):
            with self.subTest(scenario=scenario), tempfile.TemporaryDirectory() as temp:
                backup = Path(temp) / 'backup'
                backup.mkdir()
                (backup / 'manifest.json').write_text('{}', encoding='utf-8')
                args = [str(BASE / 'deploy/failure.sh'), sys.executable, str(BASE / 'deploy/snapshot.py'), str(backup), temp, scenario]
                result = subprocess.run([bash, '-c', script, 'test-failure', *args], capture_output=True, text=True)
                self.assertEqual(result.returncode, expected)
                self.assertTrue((Path(temp) / 'incomplete').exists())
                history = json.loads((backup / 'state.json').read_text(encoding='utf-8'))
                self.assertEqual(history[-1]['phase'], 'api-activation')
                self.assertEqual(history[-1]['status'], 'failed')

    # L'ordre per renovar el certificat s'ha d'instal·lar abans de res que pugui engegar Certbot.
    def test_scoped_hook_installed_before_any_certbot_or_package_operation(self):
        lines = (BASE / 'deploy.sh').read_text(encoding='utf-8').splitlines()
        hook = next(i for i, line in enumerate(lines) if line.startswith('install -m 0750 deploy/renew-haraka.sh '))
        operations = [i for i, line in enumerate(lines) if line.lstrip().startswith(('certbot ', 'apt-get '))]
        self.assertTrue(operations)
        self.assertTrue(all(hook < i for i in operations), 'Old Haraka hook could run before replacement')

    # Els serveis es tanquen abans de tocar res i no s'obren fins que tot està comprovat.
    def test_coordinated_barrier_precedes_schema_plugins_runtime_and_reopen(self):
        script = (BASE / 'deploy.sh').read_text(encoding='utf-8')
        barrier = script.index('\nadmission_begin\n')
        for change in ('checkpoint release-and-permissions', 'checkpoint schema-and-internal-credential',
                       'checkpoint smtp-activation'):
            self.assertLess(barrier, script.index(change))
        self.assertLess(script.index('checkpoint coordinated-policy-check'), script.index('\nadmission_open\n'))
        self.assertIn('UMask=0007', script)
        self.assertNotIn('systemctl restart proj2-haraka', script)
        self.assertNotIn('systemctl restart proj2-api', script)

    # La configuració es canvia amb Haraka aturat, i la carpeta de la cua de correus no es toca mai.
    def test_haraka_config_installed_while_stopped_and_queue_untouched(self):
        script = (BASE / 'deploy.sh').read_text(encoding='utf-8')
        install = script.index('"base-haraka/config/$f" "$haraka/config/$f"\ndone')
        self.assertLess(script.index('\nadmission_begin\n'), install)
        self.assertLess(install, script.index('\nadmission_open\n'))
        names = re.search(r'^config_files=\((.*)\)$', script, re.M).group(1).split()
        self.assertNotIn('queue_dir', names)
        for name in names:
            self.assertTrue((BASE / 'base-haraka/config' / name).is_file(), name)

    # La còpia conserva les dades, no se'n pot fer una a sobre d'una altra i, si s'espatlla, es detecta.
    def test_private_snapshot_online_sqlite_and_corruption_detection(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / 'root'
            for name in snapshot.DATABASES.values():
                file = root / name
                file.parent.mkdir(parents=True, exist_ok=True)
                with closing(sqlite3.connect(file)) as db:
                    db.execute('CREATE TABLE sample(value TEXT)')
                    db.execute("INSERT INTO sample VALUES('preserved')")
                    db.commit()
            cert_dir = root / 'etc/letsencrypt/live/test'
            cert_dir.mkdir(parents=True)
            (cert_dir / 'fixture.txt').write_text('private fixture', encoding='utf-8')
            output = Path(temp) / 'backup'
            snapshot.create_snapshot(output, root, services=False)
            manifest = snapshot.verify_snapshot(output)
            self.assertEqual(len(manifest['databases']), 2)
            with closing(sqlite3.connect(output / 'clients.db')) as db:
                self.assertEqual(db.execute('SELECT value FROM sample').fetchone()[0], 'preserved')
            snapshot.checkpoint(output, 'certificates', 'failed')
            state = json.loads((output / 'state.json').read_text(encoding='utf-8'))
            self.assertEqual(state[-1]['phase'], 'certificates')
            self.assertEqual(state[-1]['status'], 'failed')
            with self.assertRaises(RuntimeError):
                snapshot.create_snapshot(output, root, services=False)
            with (output / 'config.tar.gz').open('ab') as file:
                file.write(b'corruption')
            with self.assertRaises(RuntimeError):
                snapshot.verify_snapshot(output)

    # Sense la base de dades de clients no hi ha còpia bona: ha de fallar.
    def test_missing_clients_db_never_produces_valid_manifest(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(RuntimeError):
                snapshot.create_snapshot(Path(temp) / 'backup', Path(temp) / 'root', services=False)
            self.assertFalse((Path(temp) / 'backup/manifest.json').exists())


if __name__ == '__main__':
    unittest.main()
