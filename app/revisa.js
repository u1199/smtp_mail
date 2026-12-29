'use strict';
// Eina de l'operador per revisar els comptes del portal.
// Exemple: node revisa.js aprova marta@exemple.cat marta avisos@laremesa.es
const { readFileSync } = require('node:fs');
const { openDb, keyHash, newKey, passwordHash } = require('./db');
const { mailbox } = require('./validation');
const { atomic, GRANT_USER } = require('../base-haraka/plugins/client_policy');
const [accio, correuOriginal = '', client = '', remitent] = process.argv.slice(2);
const correu = correuOriginal.toLowerCase();

// Comptes que encara no tenen client.
function llista(db) {
  const pendents = db.prepare('SELECT correu,nom,organitzacio,us FROM comptes WHERE client IS NULL ORDER BY creat').all();
  for (const c of pendents) console.log(JSON.stringify(c));
}

// Activa un compte a mà. Normalment ja ho fa l'enllaç del correu.
function aprova(db, compte) {
  if (compte.client || !/^[a-zA-Z0-9_.@-]{1,128}$/.test(client) || client === GRANT_USER) throw new Error();
  if (db.prepare('SELECT 1 FROM smtp_internal WHERE usuari=?').get(client)) throw new Error();
  // Comprova el client i enllaça el compte alhora: si res falla, no es canvia res.
  atomic(db, () => {
    const existent = db.prepare('SELECT authorized_from,api_key_hash FROM clients WHERE usuari=?').get(client);
    let clauVisible = 0;
    if (existent) {
      // Client existent: conserva el seu remitent, la clau i el consum.
      if (!existent.api_key_hash || (remitent && remitent !== existent.authorized_from)) throw new Error();
      clauVisible = 1;
    } else {
      // Client nou: cal el remitent autoritzat.
      if (!mailbox(remitent)) throw new Error();
      db.prepare('INSERT INTO clients(usuari,authorized_from,api_key_hash) VALUES(?,?,?)').run(client, remitent, keyHash(newKey()));
    }
    db.prepare('UPDATE comptes SET client=?, clau_visible=? WHERE correu=?').run(client, clauVisible, correu);
  });
  console.log('Compte aprovat.');
}

// Es llegeix per stdin perquè la contrasenya no quedi a l'historial del terminal.
function contrasenya(db) {
  const nova = readFileSync(0, 'utf8').trimEnd();
  if (nova.length < 12 || nova.length > 200) throw new Error();
  db.prepare('UPDATE comptes SET hash=? WHERE correu=?').run(passwordHash(nova), correu);
  db.prepare('DELETE FROM sessions WHERE compte=?').run(correu);
  console.log('Contrasenya canviada i sessions tancades.');
}

// Esborra el compte del portal amb els contactes, les sessions i l'historial. El client es conserva.
function esborra(db) {
  db.prepare('DELETE FROM comptes WHERE correu=?').run(correu);
  console.log('Compte del portal esborrat. El client SMTP/API es conserva.');
}

let db;
try {
  db = openDb();
  const compte = db.prepare('SELECT client FROM comptes WHERE correu=?').get(correu);
  if (accio === 'llista') llista(db);
  else if (!compte) throw new Error();
  else if (accio === 'aprova') aprova(db, compte);
  else if (accio === 'contrasenya') contrasenya(db);
  else if (accio === 'esborra') esborra(db);
  else throw new Error();
} catch {
  // Qualsevol error acaba aquí: no diu el motiu, només com s'utilitza.
  console.error('Operació rebutjada. Ús: revisa.js llista | aprova CORREU CLIENT [REMITENT] | contrasenya CORREU (per stdin) | esborra CORREU');
  process.exitCode = 1;
} finally { db?.close(); }
