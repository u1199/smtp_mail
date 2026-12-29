'use strict';
// Proves amb un Haraka de debò: l'API i l'SMTP han de respectar les mateixes normes. Descarta els correus en lloc d'enviar-los.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const tls = require('node:tls');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { migrate, openDb, passwordHash, newKey, keyHash } = require('../db');
const { createApp } = require('../server');
const { createTransport } = require('../smtp');
const policy = require('../../base-haraka/plugins/client_policy');
const password = 'local-synthetic-password';
const recipient = 'recipient@example.test';
const root = path.resolve(__dirname, '../..');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Client SMTP mínim, per poder enviar cada ordre a mà i mirar el codi de resposta.
class Session {
  // Escolta la connexió i en guarda les línies. Es torna a cridar després de xifrar-la.
  attach(socket) {
    this.socket = socket; this.buffer = ''; this.lines = []; this.waiter = null;
    socket.setTimeout(5000, () => socket.destroy(new Error('SMTP timeout')));
    socket.on('error', () => {});
    this.receive = data => {
      this.buffer += data.toString(); let i;
      while ((i = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, i).trimEnd(); this.buffer = this.buffer.slice(i + 1);
        this.lines.push(line);
      }
      if (this.waiter) { const resolve = this.waiter; this.waiter = null; resolve(); }
    };
    socket.on('data', this.receive);
  }
  // Espera una resposta sencera i en retorna el codi (250, 550…).
  async reply() {
    let line;
    do {
      while (!this.lines.length) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('SMTP response timeout')), 5000);
          this.waiter = () => { clearTimeout(timer); resolve(); };
        });
      }
      line = this.lines.shift();
    } while (/^\d{3}-/.test(line));
    return Number(line.slice(0, 3));
  }
  async cmd(command) { this.socket.write(command + '\r\n'); return this.reply(); }
  async auth(user, pass = password) { return this.cmd('AUTH PLAIN ' + Buffer.from('\0' + user + '\0' + pass).toString('base64')); }
  // Remitent i destinatari.
  async envelope(from = 'a@example.test', to = recipient) {
    assert.equal(await this.cmd('MAIL FROM:<' + from + '>'), 250);
    return this.cmd('RCPT TO:<' + to + '>');
  }
  // Cos del correu. 'extra' permet afegir-hi capçaleres.
  async data(from = 'a@example.test', extra = '') {
    const code = await this.cmd('DATA'); if (code !== 354) return code;
    return this.cmd('From: ' + from + '\r\nTo: ' + recipient + '\r\nSubject: isolated test\r\n' + extra + '\r\nLocal only.\r\n.');
  }
}
// Engega Haraka en una carpeta temporal, amb certificat propi i dos clients (a i b), i l'API al davant.
async function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj2-policy-'));
  fs.mkdirSync(path.join(dir, 'config')); fs.mkdirSync(path.join(dir, 'plugins'));
  const filename = path.join(dir, 'clients.db'); await migrate(filename);
  const db = openDb(filename), keys = { a: newKey(), b: newKey() };
  for (const user of ['a','b']) db.prepare('INSERT INTO clients(usuari,hash,api_key_hash,authorized_from,daily_limit) VALUES(?,?,?,?,?)')
    .run(user, passwordHash(password), keyHash(keys[user]), user + '@example.test', 20);
  db.prepare('INSERT INTO smtp_internal(usuari,hash) VALUES(?,?)').run('internal', passwordHash(password));
  for (const name of ['auth_clients', 'client_policy']) fs.copyFileSync(path.join(root, 'base-haraka/plugins/' + name + '.js'), path.join(dir, 'plugins/' + name + '.js'));
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',path.join(dir,'config/tls_key.pem'),'-out',path.join(dir,'config/tls_cert.pem')], { stdio: 'ignore' });
  const cert = fs.readFileSync(path.join(dir, 'config/tls_cert.pem'));
  fs.copyFileSync(path.join(root,'base-haraka/node_modules/Haraka/config/connection.ini'), path.join(dir,'config/connection.ini'));
  const probe = net.createServer(); await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
  const configs = { 'smtp.ini': `listen=127.0.0.1:${port}\nnodes=0\n`, plugins: 'tls\nauth_clients\nqueue/discard\n', me: 'localhost\n', 'log.ini': 'level=ERROR\n', queue_dir: path.join(dir,'queue') };
  for (const [file, value] of Object.entries(configs)) fs.writeFileSync(path.join(dir,'config',file), value);
  const child = spawn(process.execPath, [path.join(root, 'base-haraka/node_modules/Haraka/bin/haraka'), '-c', dir],
    { env: { ...process.env, DB_PATH: filename, YES_REALLY_DO_DISCARD: '1' }, stdio: ['ignore','pipe','pipe'] });
  let output = ''; child.stdout.on('data', data => { output += data; }); child.stderr.on('data', data => { output += data; });
  const sockets = [];
  t.after(async () => {
    for (const s of sockets) s.socket.destroy();
    if (child.exitCode === null) { child.kill(); await once(child, 'exit'); }
    db.close(); fs.rmSync(dir, { recursive: true, force: true });
  });
  // Obre una connexió SMTP, la xifra i, si es demana, hi entra amb un client.
  async function session(user, pass = password) {
    const s = new Session(); const socket = net.connect(port, '127.0.0.1'); s.attach(socket); sockets.push(s);
    assert.equal(await s.reply(), 220); assert.equal(await s.cmd('EHLO localhost'), 250);
    assert.equal(await s.cmd('STARTTLS'), 220);
    socket.removeListener('data', s.receive);
    const secure = tls.connect({ socket, ca: cert, servername: 'localhost', rejectUnauthorized: true });
    await once(secure, 'secureConnect'); s.attach(secure);
    assert.equal(await s.cmd('EHLO localhost'), 250);
    if (user) assert.equal(await s.auth(user, pass), 235);
    return s;
  }
  // Espera que Haraka estigui a punt.
  let ready = false;
  for (let i=0; i<100; i++) {
    if (child.exitCode !== null) throw new Error('Haraka failed: ' + output);
    try { const socket = net.connect(port, '127.0.0.1'); await once(socket, 'connect'); socket.destroy(); ready = true; break; }
    catch { await pause(50); }
  }
  assert.ok(ready, output);
  const transport = createTransport({ SMTP_HOST: '127.0.0.1', SMTP_PORT: port, SMTP_SERVERNAME: 'localhost', SMTP_USER: 'internal', SMTP_PASSWORD: password }, cert);
  const app = createApp({ db, transport, requestLimit: 1000 });
  const server = await new Promise(resolve => { const s = app.listen(0,'127.0.0.1', () => resolve(s)); });
  t.after(async () => { app.locals.dispose(); transport.close(); await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); });
  const send = (user = 'a', body = {}) => fetch(`http://127.0.0.1:${server.address().port}/api/enviar`, {
    method: 'POST', headers: { Authorization: 'Bearer '+keys[user], 'Content-Type': 'application/json' },
    body: JSON.stringify({ destinatari: recipient, assumpte: 'Local only', text: 'Synthetic', ...body }) });
  return { db, session, send, keys, filename, output: () => output };
}
// API i SMTP gasten el mateix límit. Cada client només pot fer servir el seu remitent, i un sol destinatari per correu.
test('real Haraka: API and SMTP share quota, isolate A/B, enforce senders and single RCPT', async t => {
  const f = await fixture(t); f.db.exec("UPDATE clients SET daily_limit=2 WHERE usuari='a'");
  assert.equal((await f.send()).status, 200, f.output());
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 1);
  const a = await f.session('a'); assert.equal(await a.envelope(), 250);
  assert.equal(await a.cmd('RCPT TO:<second@example.test>'), 550);
  assert.equal(await a.cmd('RCPT TO:<'+recipient+'>'), 550);
  assert.equal(await a.data(), 250, f.output());
  assert.equal((await f.send()).status, 429);
  assert.equal(await a.envelope(), 450);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 2);
  assert.equal((await f.send('b')).status, 200);
  const b = await f.session('b'); assert.equal(await b.cmd('MAIL FROM:<a@example.test>'), 550);
  assert.equal(await b.envelope('b@example.test'), 250);
  assert.equal(await b.data('a@example.test', 'X-Client-Id: a\r\n'), 550);
  for (const extra of ['From: b@example.test\r\n', 'Sender: a@example.test\r\n']) {
    assert.equal(await b.envelope('b@example.test'), 250);
    assert.equal(await b.data('b@example.test', extra), 550);
  }
  assert.equal(await b.envelope('b@example.test'), 250);
  assert.equal(await b.data('Client B <b@example.test>', 'X-Client-Id: a\r\n'), 250);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 2);
  assert.equal((await f.send('b', { remitent: 'a@example.test' })).status, 403);
  const internal = await f.session('internal'); assert.equal(await internal.cmd('MAIL FROM:<a@example.test>'), 550);
  const unauth = await f.session(); assert.equal(await unauth.cmd('MAIL FROM:<a@example.test>'), 550);
});
// El màxim de fitxers passa per tot el camí sense que cap peça el rebutgi.
test('real Haraka: 5 MB of attachments pass through API, STARTTLS and Haraka', async t => {
  const f = await fixture(t), contingut = Buffer.alloc(5 * 1024 * 1024, 7).toString('base64');
  assert.equal((await f.send('a', { adjunts: [{ nom: 'foto.jpg', contingut }] })).status, 200, f.output());
});
// Suspendre un client o canviar-li la contrasenya, el remitent, el límit o la clau també afecta les connexions que ja eren obertes.
test('real Haraka: suspension, rotation, sender/limit changes and API revocation in open sessions', async t => {
  const f = await fixture(t), a = await f.session('a');
  f.db.exec("UPDATE clients SET active=0 WHERE usuari='a'");
  assert.equal((await f.send()).status, 403); assert.equal(await a.cmd('MAIL FROM:<a@example.test>'), 550);
  f.db.exec("UPDATE clients SET active=1 WHERE usuari='a'");
  assert.equal(await a.envelope(), 250);
  f.db.exec("UPDATE clients SET authorized_from='new@example.test' WHERE usuari='a'");
  assert.equal(await a.data(), 554);
  const duringData = await f.session('b');
  assert.equal(await duringData.envelope('b@example.test'), 250);
  assert.equal(await duringData.cmd('DATA'), 354);
  f.db.exec("UPDATE clients SET active=0 WHERE usuari='b'");
  assert.equal(await duringData.cmd('From: b@example.test\r\nSubject: isolated\r\n\r\nLocal.\r\n.'), 550);
  f.db.exec("UPDATE clients SET active=1 WHERE usuari='b'");
  await a.cmd('RSET'); f.db.exec("UPDATE clients SET authorized_from='a@example.test' WHERE usuari='a'");
  assert.equal(await a.envelope(), 250);
  f.db.prepare("UPDATE clients SET hash=? WHERE usuari='a'").run(passwordHash('changed-synthetic-password'));
  assert.equal(await a.data(), 554);
  const identity = { channel: 'api', user: 'b', credential: keyHash(f.keys.b) };
  const token = policy.issue(f.db, identity, 'b@example.test', recipient);
  const grant = await f.session(policy.GRANT_USER, token);
  f.db.exec("UPDATE clients SET api_key_hash=NULL WHERE usuari='b'");
  assert.equal(await grant.cmd('MAIL FROM:<b@example.test>'), 550);
  assert.equal((await f.send('b')).status, 401);
  const b = await f.session('b'); assert.equal(await b.envelope('b@example.test'), 250);
  f.db.exec("UPDATE clients SET daily_limit=1 WHERE usuari='b'");
  assert.equal(await b.data('b@example.test'), 451);
});
// El permís d'un sol ús només val per al seu destinatari, caduca i no es pot aprofitar dos cops.
test('real Haraka: grants are recipient-bound, expire and cannot be replayed after RSET', async t => {
  const f = await fixture(t), identity = { channel:'api', user:'a', credential:keyHash(f.keys.a) };
  const token = policy.issue(f.db, identity, 'a@example.test', recipient);
  const s = await f.session(policy.GRANT_USER, token);
  assert.equal(await s.envelope('a@example.test','wrong@example.test'), 550);
  assert.equal(await s.cmd('RCPT TO:<'+recipient+'>'), 250);
  await s.cmd('RSET'); assert.equal(await s.cmd('MAIL FROM:<a@example.test>'), 550);
  const replay = await f.session(); assert.equal(await replay.auth(policy.GRANT_USER, token), 535);
  const expired = policy.issue(f.db, identity, 'a@example.test', recipient, Date.now()-400000);
  assert.equal(await replay.auth(policy.GRANT_USER, expired), 535);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 2);
});
// Dues connexions amb el mateix permís alhora: només una el pot gastar.
test('real Haraka: two authenticated sessions race for one grant, consuming only once', async t => {
  const f = await fixture(t), identity = { channel:'api', user:'a', credential:keyHash(f.keys.a) };
  const token = policy.issue(f.db,identity,'a@example.test',recipient);
  const sessions = await Promise.all([f.session(policy.GRANT_USER,token),f.session(policy.GRANT_USER,token)]);
  for (const s of sessions) assert.equal(await s.cmd('MAIL FROM:<a@example.test>'),250);
  const results = await Promise.all(sessions.map(s=>s.cmd('RCPT TO:<'+recipient+'>')));
  assert.deepEqual(results.sort(),[250,550]);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count,1);
  assert.equal(f.db.prepare('SELECT count(*) n FROM smtp_admissions WHERE used_by IS NOT NULL').get().n,1);
});
// Enviant alhora per l'API i per SMTP no es pot superar el límit. Si falla la base de dades, no s'accepta res.
test('real Haraka: concurrent API/SMTP admissions never exceed shared limit; DB errors fail closed', async t => {
  const f = await fixture(t); f.db.exec("UPDATE clients SET daily_limit=3 WHERE usuari='a'");
  const sessions = await Promise.all(Array.from({ length:5 }, () => f.session('a')));
  const codes = await Promise.all([...sessions.map(s => s.envelope()), ...Array.from({ length:5 }, async () => (await f.send()).status)]);
  assert.equal(codes.filter(code => code===250 || code===200).length, 3);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 3);
  f.db.exec('ALTER TABLE clients RENAME TO unavailable_clients');
  assert.equal((await f.send()).status, 503);
  const b = await f.session(); assert.equal(await b.auth('b'), 535);
  assert.equal(await sessions[0].cmd('MAIL FROM:<a@example.test>'), 450);
});
// Si un correu es deixa a mitges, compta igualment: val més comptar-ne un de més que passar-se del límit.
test('real Haraka: busy DB, rollback and abandoned SMTP transaction keep conservative accounting', async t => {
  const f = await fixture(t), s = await f.session('a'), lock = openDb(f.filename);
  try {
    lock.exec('BEGIN IMMEDIATE');
    assert.equal(await s.envelope(), 450);
    lock.exec('ROLLBACK');
  } finally { lock.close(); }
  assert.equal(f.db.prepare('SELECT count(*) n FROM api_usage').get().n, 0);
  assert.equal(await s.cmd('RCPT TO:<'+recipient+'>'), 250);
  s.socket.destroy();
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 1);
  f.db.exec(`CREATE TRIGGER reject_grant BEFORE INSERT ON smtp_admissions BEGIN SELECT RAISE(ABORT,'synthetic'); END`);
  assert.equal((await f.send()).status, 503);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 1);
  f.db.exec('DROP TRIGGER reject_grant');
  assert.equal((await f.send()).status, 200);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='a'").get().count, 2);
});
// De la versió 1 a la 2: només afegeix taules i conserva el consum i les claus.
test('migration v1 -> v2: additive, repeatable, reversible, preserves usage and credentials', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'proj2-upgrade-'));
  t.after(() => fs.rmSync(dir, { recursive:true, force:true }));
  const filename = path.join(dir,'clients.db'); await migrate(filename);
  let db = openDb(filename);
  db.exec(`DROP TABLE smtp_admissions; DELETE FROM api_schema WHERE version=2;
    INSERT INTO clients(usuari,hash,authorized_from,api_key_hash) VALUES('legacy','old-password-hash','legacy@example.test','old-api-hash');
    INSERT INTO api_usage VALUES('legacy','2026-12-27',42);
    INSERT INTO smtp_internal VALUES('internal','old-internal-hash',1);`);
  db.close();
  assert.ok(await migrate(filename)); assert.equal(await migrate(filename), null);
  db = openDb(filename);
  assert.equal(db.prepare('SELECT count FROM api_usage').get().count, 42);
  assert.equal(db.prepare('SELECT hash FROM clients').get().hash, 'old-password-hash');
  assert.equal(db.prepare('SELECT api_key_hash FROM clients').get().api_key_hash, 'old-api-hash');
  assert.equal(db.prepare('SELECT hash FROM smtp_internal').get().hash, 'old-internal-hash');
  db.exec('DROP TABLE smtp_admissions; DELETE FROM api_schema WHERE version=2');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); db.close();
});
