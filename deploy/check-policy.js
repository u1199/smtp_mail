'use strict';
// Called with admission stopped. Never changes business data or reveals it.
const { accessSync, constants, existsSync } = require('node:fs');
const path = require('node:path');
// runuser inherits the deployer's 0077; mirror the service units for new journals.
process.umask(0o007);
const [release, filename] = process.argv.slice(2);
let db;
try {
  for (const file of [path.dirname(filename),filename,filename+'-wal',filename+'-shm']) {
    if (existsSync(file)) accessSync(file, constants.R_OK | constants.W_OK);
  }
  db = require(path.join(release,'base-haraka/plugins/client_policy')).connect(filename);
  db.exec('BEGIN IMMEDIATE; ROLLBACK;');
  console.log('Policy schema and SQLite service access: OK. No business data changed.');
} catch { console.error('Policy/service access check failed. Admission must remain blocked.'); process.exitCode = 1; }
finally { db?.close(); }
