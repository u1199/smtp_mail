'use strict';
// Eina de l'operador per revisar els comptes del portal.
const { readFileSync } = require('node:fs');
const { openDb, keyHash, newKey, passwordHash } = require('./db');
const { mailbox } = require('./validation');
const { atomic, GRANT_USER } = require('../base-haraka/plugins/client_policy');
const [accio, correuOriginal = '', client = '', remitent] = process.argv.slice(2);
const correu = correuOriginal.toLowerCase();
let db;
try {
  db = openDb();
  const compte = db.prepare('SELECT client FROM comptes WHERE correu=?').get(correu);
  if (accio === 'llista') {
    for (const c of db.prepare('SELECT correu,nom,organitzacio,us FROM comptes WHERE client IS NULL ORDER BY creat').all()) console.log(JSON.stringify(c));
  } else if (!compte) throw new Error();
  else if (accio === 'aprova') {
    if (compte.client || !/^[a-zA-Z0-9_.@-]{1,128}$/.test(client) || client === GRANT_USER) throw new Error();
    if (db.prepare('SELECT 1 FROM smtp_internal WHERE usuari=?').get(client)) throw new Error();
    atomic(db, () => {
      const existent = db.prepare('SELECT authorized_from,api_key_hash FROM clients WHERE usuari=?').get(client);
      // Client nou: cal el remitent autoritzat. Client existent: conserva el seu remitent, la clau i el consum.
      if (existent ? remitent && remitent !== existent.authorized_from : !mailbox(remitent)) throw new Error();
      if (!existent) db.prepare('INSERT INTO clients(usuari,authorized_from,api_key_hash) VALUES(?,?,?)').run(client, remitent, keyHash(newKey()));
      else if (!existent.api_key_hash) throw new Error();
      db.prepare('UPDATE comptes SET client=?, clau_visible=? WHERE correu=?').run(client, existent ? 1 : 0, correu);
    });
    console.log('Compte aprovat.');
  } else if (accio === 'contrasenya') {
    const nova = readFileSync(0, 'utf8').trimEnd();
    if (nova.length < 12 || nova.length > 200) throw new Error();
    db.prepare('UPDATE comptes SET hash=? WHERE correu=?').run(passwordHash(nova), correu);
    db.prepare('DELETE FROM sessions WHERE compte=?').run(correu);
    console.log('Contrasenya canviada i sessions tancades.');
  } else if (accio === 'esborra') {
    db.prepare('DELETE FROM comptes WHERE correu=?').run(correu);
    console.log('Compte del portal esborrat. El client SMTP/API es conserva.');
  } else throw new Error();
} catch {
  console.error('Operació rebutjada. Ús: revisa.js llista | aprova CORREU CLIENT [REMITENT] | contrasenya CORREU (per stdin) | esborra CORREU');
  process.exitCode = 1;
} finally { db?.close(); }
