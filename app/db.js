'use strict';
const { DatabaseSync, backup } = require('node:sqlite');
const { randomBytes, createHash, scryptSync, timingSafeEqual } = require('node:crypto');
const { mkdirSync, chmodSync } = require('node:fs');
const path = require('node:path');
const defaultPath = '/var/lib/proj2-haraka/clients.db';
const keyHash = key => createHash('sha256').update(key).digest('hex');
const newKey = () => 'proj2_' + randomBytes(32).toString('base64url');
function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
function passwordMatches(password, stored) {
  if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored || '')) return false;
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}
// Comptes del portal: només afegeix taules. La versió d'api_schema és la de la política SMTP/API i no canvia.
const ACCOUNTS = `
  CREATE TABLE IF NOT EXISTS comptes (
    correu TEXT PRIMARY KEY, nom TEXT NOT NULL, us TEXT NOT NULL, hash TEXT NOT NULL, creat INTEGER NOT NULL,
    client TEXT UNIQUE REFERENCES clients(usuari), clau_visible INTEGER NOT NULL DEFAULT 0, versio INTEGER NOT NULL DEFAULT 0, organitzacio TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE, expira INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS contactes (
    id INTEGER PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE,
    nom TEXT NOT NULL, correu TEXT NOT NULL, UNIQUE(compte, correu));
  CREATE TABLE IF NOT EXISTS grups (
    id INTEGER PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE,
    nom TEXT NOT NULL, UNIQUE(compte, nom));
  CREATE TABLE IF NOT EXISTS grup_contactes (
    grup INTEGER NOT NULL REFERENCES grups(id) ON DELETE CASCADE,
    contacte INTEGER NOT NULL REFERENCES contactes(id) ON DELETE CASCADE, PRIMARY KEY(grup, contacte));
  CREATE TABLE IF NOT EXISTS verificacions (
    compte TEXT PRIMARY KEY REFERENCES comptes(correu) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE,
    expira INTEGER NOT NULL, enviats INTEGER NOT NULL, darrer INTEGER NOT NULL);`;
function openDb(filename = process.env.DB_PATH || defaultPath) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  return db;
}
async function migrate(filename = process.env.DB_PATH || defaultPath, backupDir = path.join(path.dirname(filename), 'backups')) {
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const db = openDb(filename);
  const columns = db.prepare('PRAGMA table_info(clients)').all().map(c => c.name);
  const version = db.prepare("SELECT name FROM sqlite_master WHERE name='api_schema'").get()
    ? db.prepare('SELECT max(version) version FROM api_schema').get().version : 0;
  const deComptes = db.prepare('PRAGMA table_info(comptes)').all().map(c => c.name), accounts = deComptes.includes('organitzacio');
  if (version >= 2 && accounts) { db.close(); return null; }
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const snapshot = path.join(backupDir, `clients-${Date.now()}-${randomBytes(4).toString('hex')}.db`);
  try {
    await backup(db, snapshot);
    chmodSync(snapshot, 0o600);
    const copy = new DatabaseSync(snapshot, { readOnly: true });
    try { if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Backup integrity'); }
    finally { copy.close(); }
    db.exec('BEGIN IMMEDIATE');
    if (version < 1) {
      db.exec('CREATE TABLE IF NOT EXISTS clients (usuari TEXT PRIMARY KEY, hash TEXT)');
      for (const [name, type] of Object.entries({ active: 'INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))', api_key_hash: 'TEXT', authorized_from: 'TEXT', daily_limit: 'INTEGER NOT NULL DEFAULT 100 CHECK(daily_limit>0)' })) {
        if (!columns.includes(name)) db.exec(`ALTER TABLE clients ADD COLUMN ${name} ${type}`);
      }
      db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS clients_api_key ON clients(api_key_hash) WHERE api_key_hash IS NOT NULL;
        CREATE TABLE smtp_internal (usuari TEXT PRIMARY KEY, hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE api_usage (usuari TEXT NOT NULL REFERENCES clients(usuari), day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(usuari,day));
        CREATE TABLE api_schema (version INTEGER PRIMARY KEY);
        INSERT INTO api_schema VALUES(1);`);
    }
    if (version < 2) db.exec(`CREATE TABLE smtp_admissions (
      token_hash TEXT PRIMARY KEY, usuari TEXT NOT NULL REFERENCES clients(usuari),
      credential TEXT NOT NULL, sender TEXT NOT NULL, recipient TEXT NOT NULL,
      day TEXT NOT NULL, expires INTEGER NOT NULL, used_by TEXT);
      CREATE INDEX smtp_admissions_expiry ON smtp_admissions(expires);
      INSERT INTO api_schema VALUES(2);`);
    db.exec(ACCOUNTS);
    if (deComptes.length && !accounts) db.exec("ALTER TABLE comptes ADD COLUMN organitzacio TEXT NOT NULL DEFAULT ''");
    db.exec('COMMIT');
    return snapshot;
  } catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
  finally { db.close(); }
}
module.exports = { openDb, migrate, keyHash, newKey, passwordHash, passwordMatches };
if (require.main === module) migrate().then(file => console.log(file ? 'Migració completada amb còpia privada.' : 'Esquema ja actualitzat.')).catch(() => { console.error('Migració fallida; revisa els permisos i la còpia privada.'); process.exitCode = 1; });
