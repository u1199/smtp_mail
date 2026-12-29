'use strict';
// Qui pot enviar, amb quin remitent i quants correus al dia. Ho comparteixen l'API i Haraka, perquè les normes siguin les mateixes.
const { DatabaseSync } = require('node:sqlite');
const { randomBytes, createHash } = require('node:crypto');
const { statSync } = require('node:fs');
const digest = value => createHash('sha256').update(value).digest('hex');
// Usuari amb què l'API entra a Haraka. La contrasenya és un permís d'un sol ús.
const GRANT_USER = 'proj2-admission';

// Una sola adreça de correu simple, sense nom ni llistes.
function mailbox(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  return parts.length === 2 && parts[0].length <= 64 &&
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(parts[0]) &&
    parts[1].length <= 253 && parts[1].split('.').length >= 2 &&
    parts[1].split('.').every(p => /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(p));
}

// Error d'una norma. status: 403 no autoritzat, 429 límit diari.
class PolicyError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function deny(status = 403) { throw new PolicyError(status, 'Client no autoritzat.'); }

// Obre la base de dades i comprova que té les taules que calen.
function connect(filename = process.env.DB_PATH || '/var/lib/proj2-haraka/clients.db') {
  if (!statSync(filename).isFile()) throw new Error('Policy database missing');
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=1000;');
    if (db.prepare('SELECT max(version) version FROM api_schema').get().version < 2) throw new Error('Migration required');
    db.prepare('SELECT token_hash FROM smtp_admissions LIMIT 1').get();
    return db;
  } catch (error) { db.close(); throw error; }
}

// Fa tots els canvis de l'acció o cap.
function atomic(db, action) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = action(); db.exec('COMMIT'); return result; }
  catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
}

// El client ha d'estar actiu, amb la mateixa clau o contrasenya amb què ha entrat i amb el seu remitent.
function clientPolicy(db, identity, from) {
  const client = db.prepare('SELECT * FROM clients WHERE usuari=?').get(identity.user);
  const field = identity.channel === 'api' ? 'api_key_hash' : 'hash';
  if (!client?.active || !client[field] || client[field] !== identity.credential ||
      !mailbox(client.authorized_from) || client.authorized_from !== from) deny();
  return client;
}

// Suma un correu al dia d'avui. Si ja és al límit, el rebutja.
function reserve(db, client, day) {
  const row = db.prepare(`INSERT INTO api_usage(usuari,day,count) VALUES(?,?,1)
    ON CONFLICT(usuari,day) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count`)
    .get(client.usuari, day, client.daily_limit);
  if (!row) deny(429);
}

// L'API demana permís per a un correu: suma al límit i retorna un codi que només val 5 minuts,
// un sol cop i per a aquest remitent i aquest destinatari. A la base de dades només en queda el hash.
function issue(db, identity, from, recipient, time = Date.now()) {
  if (!mailbox(recipient)) deny();
  return atomic(db, () => {
    const client = clientPolicy(db, identity, from);
    const token = randomBytes(32).toString('base64url');
    const day = new Date(time).toISOString().slice(0, 10);
    reserve(db, client, day);
    db.prepare('DELETE FROM smtp_admissions WHERE expires < ?').run(time);
    db.prepare(`INSERT INTO smtp_admissions(token_hash,usuari,credential,sender,recipient,day,expires)
      VALUES(?,?,?,?,?,?,?)`).run(digest(token), client.usuari, identity.credential, from, recipient, day, time + 300000);
    return token;
  });
}

// Haraka rep el codi: comprova que és bo, no ha caducat i no s'ha fet servir, i diu de quin client és.
function grantIdentity(db, token, time = Date.now()) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) deny();
  const grant = db.prepare('SELECT * FROM smtp_admissions WHERE token_hash=?').get(digest(token));
  if (!grant || grant.expires < time || grant.used_by) deny();
  const identity = { channel: 'api', user: grant.usuari, credential: grant.credential, grant: grant.token_hash };
  clientPolicy(db, identity, grant.sender);
  return identity;
}

// Torna a comprovar el client i, si n'hi ha, el permís i el límit. 'admission' és el correu ja admès.
function validate(db, identity, from, admission, time = Date.now()) {
  if (!identity || identity.channel === 'internal') deny();
  const client = clientPolicy(db, identity, from);
  if (identity.grant) {
    const grant = db.prepare('SELECT * FROM smtp_admissions WHERE token_hash=?').get(identity.grant);
    if (!grant || grant.expires < time || grant.sender !== from ||
        (admission ? grant.used_by !== admission.id || grant.recipient !== admission.recipient : grant.used_by)) deny();
  }
  if (admission) {
    const usage = db.prepare('SELECT count FROM api_usage WHERE usuari=? AND day=?').get(client.usuari, admission.day);
    if (!usage || usage.count > client.daily_limit) deny(429);
  }
  return client;
}

// Admet el correu: marca el permís com a gastat o, si és un client SMTP directe, el suma al límit.
function admit(db, identity, from, recipient, id, time = Date.now()) {
  if (!mailbox(recipient)) deny();
  return atomic(db, () => {
    const client = validate(db, identity, from, null, time);
    let day = new Date(time).toISOString().slice(0, 10);
    // Amb permís, l'API ja l'havia sumat al límit. El 'used_by IS NULL' fa que només una connexió el pugui gastar.
    if (identity.grant) {
      const grant = db.prepare('SELECT * FROM smtp_admissions WHERE token_hash=?').get(identity.grant);
      if (grant.recipient !== recipient) deny();
      day = grant.day;
      if (!db.prepare('UPDATE smtp_admissions SET used_by=? WHERE token_hash=? AND used_by IS NULL')
        .run(id, identity.grant).changes) deny();
    } else reserve(db, client, day);
    return { id, recipient, day, user: client.usuari };
  });
}

module.exports = { mailbox, GRANT_USER, PolicyError, connect, atomic, clientPolicy, issue, grantIdentity, validate, admit };
