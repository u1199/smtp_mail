'use strict';
// Crea el compte amb què l'API es connecta a Haraka i en desa la contrasenya a .env. El crida deploy.sh.
const { randomBytes } = require('node:crypto');
const { openDb, passwordHash, passwordMatches } = require('./db');
const { mkdirSync, existsSync, writeFileSync, chmodSync } = require('node:fs');
const path = require('node:path');

// Si ja existeix, només comprova que la contrasenya de .env i la de la base de dades coincideixin.
function provision(filename = '/etc/proj2-api/.env', dbPath) {
  const db = openDb(dbPath);
  try {
    if (existsSync(filename)) {
      // Llegeix el mateix format CLAU=valor que systemd.
      process.loadEnvFile(filename);
      const row = db.prepare('SELECT hash,active FROM smtp_internal WHERE usuari=?').get(process.env.SMTP_USER);
      if (!row?.active || !passwordMatches(process.env.SMTP_PASSWORD || '', row.hash)) throw new Error('Credential mismatch');
      chmodSync(filename, 0o600);
      return;
    }
    const user = 'proj2-api-internal';
    if (db.prepare('SELECT usuari FROM clients WHERE usuari=?').get(user) || db.prepare('SELECT usuari FROM smtp_internal WHERE usuari=?').get(user)) throw new Error('Identity exists');
    mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
    const password = randomBytes(48).toString('base64url');
    // 'wx': mai trepitja un fitxer que ja hi és. Si es talla just després, el pròxim desplegament s'atura
    // i s'ha d'arreglar a mà.
    writeFileSync(filename, `DB_PATH=${dbPath || process.env.DB_PATH || '/var/lib/proj2-haraka/clients.db'}\nPORT=3000\nSMTP_HOST=127.0.0.1\nSMTP_PORT=587\nSMTP_SERVERNAME=correu.laremesa.es\nSMTP_USER=${user}\nSMTP_PASSWORD=${password}\n`, { flag: 'wx', mode: 0o600 });
    db.prepare('INSERT INTO smtp_internal(usuari,hash) VALUES(?,?)').run(user, passwordHash(password));
  } finally { db.close(); }
}
module.exports = { provision };
if (require.main === module) {
  try { provision(); console.log('Compte SMTP intern preparat; secrets conservats en privat.'); }
  catch { console.error('Provisió aturada: revisa privadament coherència del compte intern i .env.'); process.exitCode = 1; }
}
