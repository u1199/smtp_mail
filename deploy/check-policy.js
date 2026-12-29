'use strict';
// Comprova que un servei, amb el seu usuari, pot llegir i escriure la base de dades. El crida deploy.sh amb els
// serveis aturats. No canvia ni ensenya cap dada.
const { accessSync, constants, existsSync } = require('node:fs');
const path = require('node:path');
// Els mateixos permisos que tenen els serveis, per si SQLite crea fitxers nous (-wal i -shm).
process.umask(0o007);
const [release, filename] = process.argv.slice(2);
let db;
try {
  for (const file of [path.dirname(filename),filename,filename+'-wal',filename+'-shm']) {
    if (existsSync(file)) accessSync(file, constants.R_OK | constants.W_OK);
  }
  db = require(path.join(release,'base-haraka/plugins/client_policy')).connect(filename);
  // Demana permís d'escriptura i el deixa anar sense canviar res.
  db.exec('BEGIN IMMEDIATE; ROLLBACK;');
  console.log('Policy schema and SQLite service access: OK. No business data changed.');
} catch { console.error('Policy/service access check failed. Admission must remain blocked.'); process.exitCode = 1; }
finally { db?.close(); }
