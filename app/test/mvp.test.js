'use strict';
// Proves de l'API: migració, claus, límits, connexió SMTP i pantalla de prova. Cap correu no surt de l'ordinador.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const { SMTPServer } = require('smtp-server');
const { chromium } = require('@playwright/test');
const { migrate, openDb, newKey, keyHash, passwordHash } = require('../db');
const { createApp } = require('../server');
const { createTransport } = require('../smtp');
const { provision } = require('../provision-internal');
const authPlugin = require('../../base-haraka/plugins/auth_clients');
const payload = { destinatari: 'receptor@example.test', assumpte: 'PROJ2 control local', text: 'Notificació sintètica local.' };
// Munta l'API amb una base de dades temporal i un client. El correu és fals: només apunta què s'envia.
async function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj2-test-'));
  const filename = path.join(dir, 'clients.db');
  await migrate(filename);
  const db = openDb(filename), key = newKey();
  db.prepare('INSERT INTO clients(usuari,hash,authorized_from,api_key_hash,daily_limit) VALUES(?,?,?,?,?)').run('client-a', passwordHash('synthetic-password-for-tests'), 'emissor@example.test', keyHash(key), options.dailyLimit || 100);
  const sent = [];
  const transport = options.transport || { async sendMail(mail) { sent.push(mail); return { accepted: [mail.to] }; } };
  const app = createApp({ db, transport, ...options });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { app.locals.dispose(); await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const send = (body = payload, token = key) => fetch(base + '/api/enviar', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { dir, filename, db, key, sent, base, send, server };
}
// Migració: fa una còpia abans, no perd cap dada i repetir-la no canvia res.
test('migration: online backup, existing hashes/relations preserved and repeatable', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj2-migration-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const filename = path.join(dir, 'clients.db');
  let db = openDb(filename);
  db.exec("CREATE TABLE clients(usuari TEXT PRIMARY KEY,hash TEXT); INSERT INTO clients VALUES('legacy','existing-hash'); CREATE TABLE related(user TEXT REFERENCES clients(usuari)); INSERT INTO related VALUES('legacy')"); db.close();
  const snapshot = await migrate(filename);
  const copy = new DatabaseSync(snapshot, { readOnly: true });
  assert.equal(copy.prepare('SELECT hash FROM clients').get().hash, 'existing-hash');
  assert.equal(copy.prepare('PRAGMA table_info(clients)').all().length, 2); copy.close();
  assert.equal(await migrate(filename), null);
  db = openDb(filename);
  assert.equal(db.prepare('SELECT hash FROM clients').get().hash, 'existing-hash');
  assert.equal(db.prepare('SELECT count(*) n FROM related').get().n, 1);
  assert.equal(db.prepare('SELECT api_key_hash FROM clients').get().api_key_hash, null); db.close();
});
// alta_client.js: no accepta duplicats, i canviar o anul·lar la clau no toca la contrasenya SMTP.
test('CLI: create refuses duplicates; rotate and revoke preserve password and relations', async t => {
  const f = await fixture(t);
  const cli = path.resolve(__dirname, '../../base-haraka/plugins/alta_client.js');
  const env = { ...process.env, DB_PATH: f.filename };
  const run = args => spawnSync(process.execPath, [cli, ...args], { env, input: 'synthetic-password-for-tests', encoding: 'utf8' });
  const before = f.db.prepare('SELECT hash,api_key_hash FROM clients WHERE usuari=?').get('client-a');
  assert.equal(run(['create', 'client-a', 'emissor@example.test']).status, 1);
  assert.ok(f.db.prepare('SELECT hash,api_key_hash FROM clients WHERE usuari=?').get('client-a').api_key_hash === before.api_key_hash);
  const created = run(['create', 'client-b', 'b@example.test']); assert.equal(created.status, 0);
  assert.ok(/^proj2_[A-Za-z0-9_-]{43}\n$/.test(created.stdout));
  assert.equal(run(['rotate', 'client-a']).status, 0);
  assert.equal((await f.send()).status, 401);
  assert.equal(f.db.prepare('SELECT hash FROM clients WHERE usuari=?').get('client-a').hash, before.hash);
  assert.equal(run(['revoke', 'client-a']).status, 0);
  assert.equal(f.db.prepare('SELECT api_key_hash FROM clients WHERE usuari=?').get('client-a').api_key_hash, null);
});
// Amb una clau bona el correu surt, i el remitent el posa el servidor. Els fitxers privats no es poden baixar.
test('API: valid key -> SMTP accepted, server controls header and envelope sender', async t => {
  const f = await fixture(t);
  const response = await f.send(); assert.equal(response.status, 200);
  assert.equal((await response.json()).estat, 'acceptat');
  assert.equal(f.sent[0].from, 'emissor@example.test');
  assert.equal(f.sent[0].envelope.from, 'emissor@example.test');
  assert.equal(f.server.address().address, '127.0.0.1');
  assert.equal((await fetch(f.base + '/.env')).status, 404);
  assert.equal((await fetch(f.base + '/clients.db')).status, 404);
  assert.equal((await fetch(f.base + '/api/salut')).status, 200);
});
// Clau dolenta, dades que falten, salts de línia a l'assumpte, dos destinataris, camps de més o remitent d'un altre: no surt res.
test('API: invalid keys, missing data, injection, extra fields, unauthorized sender', async t => {
  const f = await fixture(t);
  assert.equal((await f.send(payload, newKey())).status, 401);
  assert.equal((await f.send({})).status, 400);
  assert.equal((await f.send({ ...payload, assumpte: 'hola\r\nBcc: other@example.test' })).status, 400);
  assert.equal((await f.send({ ...payload, destinatari: 'a@example.test,b@example.test' })).status, 400);
  assert.equal((await f.send({ ...payload, raw: { path: '/etc/passwd' } })).status, 400);
  assert.equal((await f.send({ ...payload, remitent: 'altre@example.test' })).status, 403);
  assert.equal((await f.send('{bad json')).status, 400);
  assert.equal((await f.send({ ...payload, text: 'a'.repeat(9 * 1024 * 1024) })).status, 413);
  assert.equal(f.sent.length, 0);
});
// Un client suspès, sense remitent o sense clau no pot enviar.
test('API: suspended, revoked and unconfigured clients fail closed', async t => {
  const f = await fixture(t);
  f.db.exec('UPDATE clients SET active=0'); assert.equal((await f.send()).status, 403);
  f.db.exec('UPDATE clients SET active=1, authorized_from=NULL'); assert.equal((await f.send()).status, 403);
  f.db.exec('UPDATE clients SET api_key_hash=NULL'); assert.equal((await f.send()).status, 401);
  assert.equal(f.sent.length, 0);
});
// Límit de 2 i cinc peticions alhora: només en passen dues, i el compte queda desat.
test('API: daily quota atomic under concurrent requests, persistent across connections', async t => {
  const f = await fixture(t, { dailyLimit: 2 });
  const responses = await Promise.all(Array.from({ length: 5 }, () => f.send()));
  assert.equal(responses.filter(r => r.status === 200).length, 2);
  assert.equal(responses.filter(r => r.status === 429).length, 3);
  assert.ok(responses.find(r => r.status === 429).headers.has('retry-after'));
  const second = openDb(f.filename); assert.equal(second.prepare('SELECT count FROM api_usage').get().count, 2); second.close();
});
// El límit per minut també compta els intents amb clau dolenta, i al cap d'un minut torna a zero.
test('API: request rate limit includes invalid credentials and resets after window', async t => {
  let time = Date.now(); const f = await fixture(t, { requestLimit: 2, now: () => time });
  assert.equal((await f.send(payload, 'bad')).status, 401);
  assert.equal((await f.send(payload, 'bad')).status, 401);
  assert.equal((await f.send()).status, 429);
  time += 61000; assert.equal((await f.send()).status, 200);
});
// Si el correu falla: error genèric, sense detalls interns ni reintents. El límit es gasta, per si havia sortit.
test('API: SMTP uncertainty returns generic 503, consumes reservation, no automatic retry', async t => {
  let calls = 0;
  const f = await fixture(t, { dailyLimit: 1, transport: { async sendMail() { calls++; throw new Error('private connection details'); } } });
  const r = await f.send(); assert.equal(r.status, 503);
  assert.ok(!(await r.text()).includes('private connection details'));
  assert.equal((await f.send()).status, 429); assert.equal(calls, 1);
});
// Usuari intern amb què l'API parla amb Haraka: només entra des del mateix servidor i xifrat, i reinstal·lar no li canvia la contrasenya.
test('internal credential: separate identity, exclusive env create, repeated provisioning preserves hash', async t => {
  const f = await fixture(t), envPath = path.join(f.dir, 'private', '.env');
  const oldEnv = { ...process.env };
  t.after(() => { for (const key of ['DB_PATH','PORT','SMTP_HOST','SMTP_PORT','SMTP_SERVERNAME','SMTP_USER','SMTP_PASSWORD']) { if (oldEnv[key] === undefined) delete process.env[key]; else process.env[key] = oldEnv[key]; } });
  provision(envPath, f.filename);
  const before = f.db.prepare('SELECT hash FROM smtp_internal').get().hash;
  provision(envPath, f.filename);
  assert.ok(f.db.prepare('SELECT hash FROM smtp_internal').get().hash === before);
  assert.equal(f.db.prepare('SELECT count(*) n FROM clients').get().n, 1);
  process.env.DB_PATH = f.filename;
  const check = (ip, tls, pass) => new Promise(resolve => authPlugin.check_plain_passwd({ tls: { enabled: tls }, remote: { ip } }, 'proj2-api-internal', pass, resolve));
  assert.equal(await check('127.0.0.1', true, process.env.SMTP_PASSWORD), true);
  assert.equal(await check('198.51.100.1', true, process.env.SMTP_PASSWORD), false);
  assert.equal(await check('127.0.0.1', false, process.env.SMTP_PASSWORD), false);
  assert.equal(await check('127.0.0.1', true, 'wrong'), false);
});
// Connexió xifrada de debò. Rebutja certificats desconeguts o d'un altre nom, contrasenyes dolentes i servidors sense xifrar.
test('SMTP integration: STARTTLS + verified certificate + AUTH; unknown CA, hostname, auth and plaintext rejected', async t => {
  const f = await fixture(t);
  const certPath = path.join(f.dir, 'cert.pem'), keyPath = path.join(f.dir, 'key.pem');
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',keyPath,'-out',certPath], { stdio: 'ignore' });
  const cert = fs.readFileSync(certPath), key = fs.readFileSync(keyPath);
  const bash = process.env.BASH_PATH || (process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash');
  const helper = path.resolve(__dirname, '../../deploy/certificate.sh');
  const covers = (host, seconds) => spawnSync(bash, ['-c', 'source "$1"; cert_covers "$2" "$3" "$4"', 'test-cert', helper, certPath, host, String(seconds)], { stdio: 'ignore' }).status;
  assert.equal(covers('localhost', 0), 0);
  assert.notEqual(covers('wrong.example.test', 0), 0);
  assert.notEqual(covers('localhost', 604800), 0);
  let secured = false, authenticated = false, accepted = 0;
  const smtp = new SMTPServer({ key, cert, logger: false, onAuth(auth, session, cb) {
    secured = session.secure;
    if (auth.username === 'proj2-admission') {
      try { require('../../base-haraka/plugins/client_policy').grantIdentity(flow.db, auth.password); }
      catch { return cb(new Error('Invalid admission')); }
      authenticated = true; return cb(null, { user: auth.username });
    }
    if (auth.username !== 'internal' || auth.password !== 'synthetic-password-for-tests') return cb(new Error('Invalid credentials'));
    authenticated = true; cb(null, { user: auth.username });
  }, onData(stream, session, cb) { stream.on('data', () => {}); stream.on('end', () => { accepted++; cb(); }); } });
  smtp.on('error', () => {});
  await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => smtp.close(resolve)));
  const env = { SMTP_HOST: '127.0.0.1', SMTP_PORT: smtp.server.address().port, SMTP_SERVERNAME: 'localhost', SMTP_USER: 'internal', SMTP_PASSWORD: 'synthetic-password-for-tests' };
  const transport = createTransport(env, cert);
  const flow = await fixture(t, { transport });
  assert.equal((await flow.send()).status, 200); assert.ok(secured && authenticated);
  await assert.rejects(() => createTransport(env).verify());
  await assert.rejects(() => createTransport({ ...env, SMTP_SERVERNAME: 'wrong.example.test' }, cert).verify());
  await assert.rejects(() => createTransport({ ...env, SMTP_PASSWORD: 'wrong' }, cert).verify());
  const plaintext = new SMTPServer({ disabledCommands: ['STARTTLS'], logger: false }); plaintext.on('error', () => {});
  await new Promise(resolve => plaintext.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => plaintext.close(resolve)));
  await assert.rejects(() => createTransport({ ...env, SMTP_PORT: plaintext.server.address().port }, cert).verify());
  assert.equal(accepted, 1);
});
// Pantalla de prova: envia amb una clau, i la clau no es queda ni al camp ni al navegador.
test('portal: real browser fetch, success/error, clears key and keeps storage empty', async t => {
  const f = await fixture(t); const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close()); const page = await browser.newPage();
  await page.goto(f.base + '/#prova');
  await page.locator('#api-key').fill(f.key);
  await page.locator('#to').fill(payload.destinatari);
  await page.locator('#subject').fill(payload.assumpte);
  await page.locator('#text').fill(payload.text);
  await page.locator('#send-form button[type="submit"]').click();
  await page.locator('#status[data-kind="success"]').waitFor();
  assert.equal(await page.locator('#api-key').inputValue(), '');
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  assert.equal(f.sent.length, 1);
  await page.locator('#api-key').fill(newKey()); await page.locator('#send-form button[type="submit"]').click();
  await page.locator('#status[data-kind="error"]').waitFor();
  assert.equal(f.sent.length, 1);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (process.env.PORTAL_SCREENSHOT) await page.screenshot({ path: process.env.PORTAL_SCREENSHOT, fullPage: true });
});
