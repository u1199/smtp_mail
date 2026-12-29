'use strict';
// Eina de terminal per gestionar clients: crear, canviar clau, contrasenya o remitent, suspendre i activar.
// Exemple: node alta_client.js rotate CLIENT (escriu la clau nova i la vella deixa de funcionar)
const { openDb, keyHash, newKey, passwordHash } = require('../../app/db');
const { mailbox } = require('../../app/validation');
const { readFileSync } = require('node:fs');
const [action, user, from] = process.argv.slice(2);
let db;
try {
  if (!['create', 'rotate', 'revoke', 'suspend', 'activate', 'sender', 'password'].includes(action) || !/^[a-zA-Z0-9_.@-]{1,128}$/.test(user || '')) throw new Error();
  db = openDb();
  // El compte de l'API i els interns no es poden tocar des d'aquí.
  if (user === require('./client_policy').GRANT_USER) throw new Error();
  if (db.prepare('SELECT usuari FROM smtp_internal WHERE usuari=?').get(user)) throw new Error();
  // La contrasenya es llegeix per stdin perquè no quedi a l'historial del terminal.
  if (action === 'create') {
    if (!mailbox(from)) throw new Error();
    const password = readFileSync(0, 'utf8').trimEnd();
    if (password.length < 16 || password.length > 1024) throw new Error();
    const key = newKey();
    db.prepare('INSERT INTO clients(usuari,hash,authorized_from,api_key_hash) VALUES(?,?,?,?)').run(user, passwordHash(password), from, keyHash(key));
    process.stdout.write(key + '\n');
  } else {
    if (!db.prepare('SELECT usuari FROM clients WHERE usuari=?').get(user)) throw new Error();
    if (action === 'rotate') {
      const key = newKey();
      db.prepare('UPDATE clients SET api_key_hash=? WHERE usuari=?').run(keyHash(key), user);
      process.stdout.write(key + '\n');
    } else if (action === 'revoke') db.prepare('UPDATE clients SET api_key_hash=NULL WHERE usuari=?').run(user);
    else if (action === 'sender') {
      if (!mailbox(from)) throw new Error();
      db.prepare('UPDATE clients SET authorized_from=? WHERE usuari=?').run(from, user);
    } else if (action === 'password') {
      const password = readFileSync(0, 'utf8').trimEnd();
      if (password.length < 16 || password.length > 1024) throw new Error();
      db.prepare('UPDATE clients SET hash=? WHERE usuari=?').run(passwordHash(password), user);
    } else db.prepare('UPDATE clients SET active=? WHERE usuari=?').run(action === 'activate' ? 1 : 0, user);
  }
} catch {
  // Qualsevol error acaba aquí: no diu el motiu, només com s'utilitza.
  console.error('Operació rebutjada. Ús: alta_client.js create|rotate|revoke|suspend|activate|sender|password usuari [remitent]. Migra primer; contrasenya nova per stdin (mínim 16 caràcters).');
  process.exitCode = 1;
} finally { db?.close(); }
