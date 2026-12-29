'use strict';
// Base de dades SQLite: obrir-la, crear o actualitzar les taules (node db.js) i xifrar claus i contrasenyes.
const { DatabaseSync, backup } = require('node:sqlite');
const { randomBytes, createHash, scryptSync, timingSafeEqual } = require('node:crypto');
const { mkdirSync, chmodSync } = require('node:fs');
const path = require('node:path');
const defaultPath = '/var/lib/proj2-haraka/clients.db';

// De les claus API i dels codis de sessió només se'n guarda el hash.
const keyHash = key => createHash('sha256').update(key).digest('hex');
const newKey = () => 'proj2_' + randomBytes(32).toString('base64url');

// Contrasenyes: «sal:hash». La sal fa que dues contrasenyes iguals es desin diferents.
function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
// Compara en un temps constant: el que triga no dona pistes de quantes lletres coincideixen.
function passwordMatches(password, stored) {
  if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored || '')) return false;
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

// Comptes del portal: només afegeix taules. La versió d'api_schema és la de la política SMTP/API i no canvia.
const ACCOUNTS = `
  -- 'client' és buit fins que es confirma el correu.
  CREATE TABLE IF NOT EXISTS comptes (
    correu TEXT PRIMARY KEY, nom TEXT NOT NULL, us TEXT NOT NULL, hash TEXT NOT NULL, creat INTEGER NOT NULL,
    client TEXT UNIQUE REFERENCES clients(usuari), clau_visible INTEGER NOT NULL DEFAULT 0, versio INTEGER NOT NULL DEFAULT 0, organitzacio TEXT NOT NULL DEFAULT '');
  -- Sessions obertes.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE, expira INTEGER NOT NULL);
  -- Agenda de cada compte.
  CREATE TABLE IF NOT EXISTS contactes (
    id INTEGER PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE,
    nom TEXT NOT NULL, correu TEXT NOT NULL, UNIQUE(compte, correu));
  CREATE TABLE IF NOT EXISTS grups (
    id INTEGER PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE,
    nom TEXT NOT NULL, UNIQUE(compte, nom));
  -- Quins contactes té cada grup. Un contacte pot ser en més d'un.
  CREATE TABLE IF NOT EXISTS grup_contactes (
    grup INTEGER NOT NULL REFERENCES grups(id) ON DELETE CASCADE,
    contacte INTEGER NOT NULL REFERENCES contactes(id) ON DELETE CASCADE, PRIMARY KEY(grup, contacte));
  -- Enllaços de confirmació pendents: quan caduquen i quants se n'han enviat.
  CREATE TABLE IF NOT EXISTS verificacions (
    compte TEXT PRIMARY KEY REFERENCES comptes(correu) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE,
    expira INTEGER NOT NULL, enviats INTEGER NOT NULL, darrer INTEGER NOT NULL);
  -- Historial: una fila per correu. 'lot' ajunta els d'un mateix enviament a un grup.
  CREATE TABLE IF NOT EXISTS enviaments (
    compte TEXT NOT NULL REFERENCES comptes(correu) ON DELETE CASCADE, lot TEXT NOT NULL, destinatari TEXT NOT NULL,
    assumpte TEXT NOT NULL, grup TEXT NOT NULL, adjunts TEXT NOT NULL, codi TEXT NOT NULL, quan INTEGER NOT NULL,
    PRIMARY KEY(compte, lot, destinatari));
  CREATE INDEX IF NOT EXISTS enviaments_quan ON enviaments(compte, quan);`;

// Obre la base de dades. Si l'altre servei hi està escrivint, espera fins a 5 segons.
function openDb(filename = process.env.DB_PATH || defaultPath) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  return db;
}

// Crea o actualitza les taules. Abans fa una còpia; si alguna cosa falla, ho deixa tot com estava.
// Retorna la ruta de la còpia, o null si ja estava tot al dia.
async function migrate(filename = process.env.DB_PATH || defaultPath, backupDir = path.join(path.dirname(filename), 'backups')) {
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const db = openDb(filename);
  // Mira què hi ha ara: versió de l'esquema i columnes de cada taula.
  const columnes = taula => db.prepare(`PRAGMA table_info(${taula})`).all().map(c => c.name);
  const deClients = columnes('clients'), deComptes = columnes('comptes');
  let version = 0;
  if (columnes('api_schema').length) version = db.prepare('SELECT max(version) version FROM api_schema').get().version;
  const teOrganitzacio = deComptes.includes('organitzacio');
  const comptesAlDia = teOrganitzacio && columnes('enviaments').length > 0;
  if (version >= 2 && comptesAlDia) { db.close(); return null; }

  // Còpia de seguretat, i comprova que es pot llegir.
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const snapshot = path.join(backupDir, `clients-${Date.now()}-${randomBytes(4).toString('hex')}.db`);
  try {
    await backup(db, snapshot);
    chmodSync(snapshot, 0o600);
    const copy = new DatabaseSync(snapshot, { readOnly: true });
    try { if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Backup integrity'); }
    finally { copy.close(); }

    db.exec('BEGIN IMMEDIATE');
    // Versió 1: clients amb clau API, remitent i límit diari.
    if (version < 1) {
      db.exec('CREATE TABLE IF NOT EXISTS clients (usuari TEXT PRIMARY KEY, hash TEXT)');
      const noves = {
        active: 'INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))',
        api_key_hash: 'TEXT',
        authorized_from: 'TEXT',
        daily_limit: 'INTEGER NOT NULL DEFAULT 100 CHECK(daily_limit>0)',
      };
      for (const [name, type] of Object.entries(noves)) {
        if (!deClients.includes(name)) db.exec(`ALTER TABLE clients ADD COLUMN ${name} ${type}`);
      }
      db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS clients_api_key ON clients(api_key_hash) WHERE api_key_hash IS NOT NULL;
        CREATE TABLE smtp_internal (usuari TEXT PRIMARY KEY, hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE api_usage (usuari TEXT NOT NULL REFERENCES clients(usuari), day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(usuari,day));
        CREATE TABLE api_schema (version INTEGER PRIMARY KEY);
        INSERT INTO api_schema VALUES(1);`);
    }
    // Versió 2: permisos d'un sol ús per enviar.
    if (version < 2) db.exec(`CREATE TABLE smtp_admissions (
      token_hash TEXT PRIMARY KEY, usuari TEXT NOT NULL REFERENCES clients(usuari),
      credential TEXT NOT NULL, sender TEXT NOT NULL, recipient TEXT NOT NULL,
      day TEXT NOT NULL, expires INTEGER NOT NULL, used_by TEXT);
      CREATE INDEX smtp_admissions_expiry ON smtp_admissions(expires);
      INSERT INTO api_schema VALUES(2);`);
    // Comptes del portal. Als que ja existien els falta la columna de l'organització.
    db.exec(ACCOUNTS);
    if (deComptes.length && !teOrganitzacio) db.exec("ALTER TABLE comptes ADD COLUMN organitzacio TEXT NOT NULL DEFAULT ''");
    db.exec('COMMIT');
    return snapshot;
  } catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
  finally { db.close(); }
}
module.exports = { openDb, migrate, keyHash, newKey, passwordHash, passwordMatches };

// Només quan s'executa «node db.js».
if (require.main === module) {
  migrate().then(copia => {
    if (copia) console.log('Migració completada amb còpia privada.');
    else console.log('Esquema ja actualitzat.');
  }).catch(() => {
    console.error('Migració fallida; revisa els permisos i la còpia privada.');
    process.exitCode = 1;
  });
}
