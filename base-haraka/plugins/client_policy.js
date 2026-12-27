'use strict';
// Shared by Express and Haraka. No network service and no SMTP headers as credentials.
const { DatabaseSync } = require('node:sqlite');
const { randomBytes, createHash } = require('node:crypto');
const { statSync } = require('node:fs');
const digest = value => createHash('sha256').update(value).digest('hex');
const GRANT_USER = 'proj2-admission';
function mailbox(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  return parts.length === 2 && parts[0].length <= 64 &&
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(parts[0]) &&
    parts[1].length <= 253 && parts[1].split('.').length >= 2 &&
    parts[1].split('.').every(p => /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(p));
}
class PolicyError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function deny(status = 403) { throw new PolicyError(status, 'Client no autoritzat.'); }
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
function atomic(db, action) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = action(); db.exec('COMMIT'); return result; }
  catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
}
function clientPolicy(db, identity, from) {
  const client = db.prepare('SELECT * FROM clients WHERE usuari=?').get(identity.user);
  const field = identity.channel === 'api' ? 'api_key_hash' : 'hash';
  if (!client?.active || !client[field] || client[field] !== identity.credential ||
      !mailbox(client.authorized_from) || client.authorized_from !== from) deny();
  return client;
}
function reserve(db, client, day) {
  const row = db.prepare(`INSERT INTO api_usage(usuari,day,count) VALUES(?,?,1)
    ON CONFLICT(usuari,day) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count`)
    .get(client.usuari, day, client.daily_limit);
  if (!row) deny(429);
}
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
function grantIdentity(db, token, time = Date.now()) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) deny();
  const grant = db.prepare('SELECT * FROM smtp_admissions WHERE token_hash=?').get(digest(token));
  if (!grant || grant.expires < time || grant.used_by) deny();
  const identity = { channel: 'api', user: grant.usuari, credential: grant.credential, grant: grant.token_hash };
  clientPolicy(db, identity, grant.sender);
  return identity;
}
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
function admit(db, identity, from, recipient, id, time = Date.now()) {
  if (!mailbox(recipient)) deny();
  return atomic(db, () => {
    const client = validate(db, identity, from, null, time);
    let day = new Date(time).toISOString().slice(0, 10);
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
