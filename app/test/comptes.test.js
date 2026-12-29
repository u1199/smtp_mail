'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('@playwright/test');
const { migrate, openDb, newKey, keyHash } = require('../db');
const { createApp } = require('../server');
const CORREU = 'persona@example.test', CONTRASENYA = 'contrasenya-sintetica';
// Munta una web de prova: base de dades temporal, correu fals (només apunta què s'envia) i dreceres.
async function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj2-comptes-')), filename = path.join(dir, 'clients.db');
  await migrate(filename);
  const db = openDb(filename), sent = [];
  const transport = options.transport || { async sendMail(mail) { sent.push(mail); return { accepted: [mail.to] }; } };
  const app = createApp({ db, transport, requestLimit: 1000, portal: 'https://portal.example.test', remitent: 'avisos@example.test', ...options });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { app.locals.dispose(); await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  // Dreceres: cridar l'API, revisa.js, registrar-se, entrar, fer una alta completa i enviar amb clau.
  const crida = async (method, ruta, body = {}, galeta = '', headers = {}) => {
    const opcions = { method, headers: { 'Content-Type': 'application/json', Cookie: galeta, ...headers } };
    if (method !== 'GET') opcions.body = JSON.stringify(body);
    const r = await fetch(base + '/api/compte' + ruta, opcions);
    return { status: r.status, cos: await r.json(), galeta: r.headers.get('set-cookie') };
  };
  const revisa = (args, input) => spawnSync(process.execPath, [path.resolve(__dirname, '../revisa.js'), ...args], { env: { ...process.env, DB_PATH: filename }, input, encoding: 'utf8' });
  const registra = (correu = CORREU) => crida('POST', '/registre', { correu, nom: 'Persona Prova', us: 'Avisos', contrasenya: CONTRASENYA });
  const entra = async (correu = CORREU, contrasenya = CONTRASENYA) => { const r = await crida('POST', '/sessio', { correu, contrasenya }); return { ...r, sessio: r.galeta?.split(';')[0] }; };
  const alta = async (correu = CORREU, client = 'nou', remitent = 'avisos@example.test') => { await registra(correu); assert.equal(revisa(['aprova', correu, client, remitent]).status, 0); return (await entra(correu)).sessio; };
  const api = clau => fetch(base + '/api/enviar', { method: 'POST', headers: { Authorization: 'Bearer ' + clau, 'Content-Type': 'application/json' }, body: JSON.stringify({ destinatari: 'b@example.test', assumpte: 'Prova', text: 'Local' }) });
  const enllac = () => /#confirma-([\w-]{43})/.exec(sent.findLast(m => /Confirma/.test(m.subject)).text)[1];
  const correus = () => sent.filter(m => !/Confirma/.test(m.subject));
  return { enllac, correus, db, base, sent, crida, revisa, registra, entra, alta, api };
}

// ---- Servidor: comptes i agenda ----
// Alta aprovada per l'operador. La contrasenya no es desa mai tal com és i, en sortir, la sessió deixa de servir.
test('comptes: registre pendent, revisió de l’operador i inici de sessió', async t => {
  const f = await fixture(t);
  assert.equal((await f.registra()).status, 202);
  assert.deepEqual((await f.registra()).cos, { estat: 'pendent' });
  assert.equal(f.db.prepare('SELECT count(*) n FROM comptes').get().n, 1);
  assert.ok(!f.db.prepare('SELECT hash FROM comptes').get().hash.includes(CONTRASENYA));
  assert.equal((await f.entra()).status, 403);
  assert.match(f.revisa(['llista']).stdout, /persona@example\.test/);
  assert.equal(f.revisa(['aprova', CORREU, 'nou']).status, 1);
  assert.equal(f.revisa(['aprova', CORREU, 'nou', 'avisos@example.test']).status, 0);
  assert.equal((await f.entra(CORREU, 'una-altra-contrasenya')).status, 401);
  assert.equal((await f.entra('ningu@example.test')).status, 401);
  const r = await f.entra();
  assert.match(r.galeta, /^__Host-sessio=.*HttpOnly.*Secure.*SameSite=Strict/);
  assert.deepEqual(r.cos.compte, { correu: CORREU, nom: 'Persona Prova', organitzacio: '', remitent: 'avisos@example.test', actiu: true, clau: false });
  assert.equal((await f.crida('GET', '/', {}, r.sessio)).cos.compte.correu, CORREU);
  await f.crida('DELETE', '/sessio', {}, r.sessio);
  assert.equal((await f.crida('GET', '/', {}, r.sessio)).cos.compte, null);
  assert.equal((await f.crida('GET', '/agenda', {}, r.sessio)).status, 401);
});
// El servidor torna a comprovar les dades, la sessió dura 8 hores i 10 intents dolents bloquegen l'entrada.
test('comptes: dades incorrectes, format, intents i sessió caducada', async t => {
  let ara = Date.now(); const f = await fixture(t, { now: () => ara });
  assert.equal((await f.crida('POST', '/registre', { correu: CORREU, nom: 'P Q', us: 'U', contrasenya: 'curta' })).status, 400);
  assert.equal((await f.crida('POST', '/registre', { correu: CORREU, nom: 'Organització', us: 'U', contrasenya: CONTRASENYA })).status, 400);
  assert.equal((await f.crida('POST', '/registre', {}, '', { 'Content-Type': 'text/plain' })).status, 415);
  const sessio = await f.alta();
  ara += 9 * 3600000;
  assert.equal((await f.crida('GET', '/agenda', {}, sessio)).status, 401);
  let ultim; for (let i = 0; i < 12; i++) ultim = await f.entra(CORREU, 'contrasenya-dolenta');
  assert.equal(ultim.status, 429);
});
// La clau i el portal gasten el mateix límit diari. Sense clau, el portal ha de continuar enviant.
test('comptes: la clau API creada funciona, es pot anul·lar i el portal continua enviant', async t => {
  const f = await fixture(t), sessio = await f.alta();
  const { clau } = (await f.crida('POST', '/clau', {}, sessio)).cos;
  assert.match(clau, /^proj2_[A-Za-z0-9_-]{43}$/);
  assert.equal(f.db.prepare("SELECT api_key_hash FROM clients WHERE usuari='nou'").get().api_key_hash, keyHash(clau));
  assert.equal((await f.api(clau)).status, 200);
  assert.equal((await f.crida('GET', '/', {}, sessio)).cos.compte.clau, true);
  assert.equal((await f.crida('DELETE', '/clau', {}, sessio)).status, 200);
  assert.equal((await f.api(clau)).status, 401);
  assert.equal((await f.crida('POST', '/enviar', { destinatari: 'b@example.test', assumpte: 'Prova', text: 'Local' }, sessio)).cos.codi, 'acceptat');
  assert.deepEqual(f.correus().map(m => m.from), ['avisos@example.test', 'avisos@example.test']);
  assert.equal(f.db.prepare("SELECT count FROM api_usage WHERE usuari='nou'").get().count, 2);
});
// Enllaça un compte amb un client que ja enviava per l'API. Si l'operador el suspèn, tampoc no pot enviar pel portal.
test('comptes: un client existent conserva clau i remitent; revocar o suspendre el bloqueja', async t => {
  const f = await fixture(t), clau = newKey();
  f.db.prepare('INSERT INTO clients(usuari,authorized_from,api_key_hash) VALUES(?,?,?)').run('antic', 'antic@example.test', keyHash(clau));
  await f.registra();
  assert.equal(f.revisa(['aprova', CORREU, 'antic', 'altre@example.test']).status, 1);
  assert.equal(f.revisa(['aprova', CORREU, 'antic']).status, 0);
  const { sessio, cos } = await f.entra();
  assert.equal(cos.compte.clau, true); assert.equal((await f.api(clau)).status, 200);
  f.db.prepare('UPDATE clients SET active=0').run();
  assert.equal((await f.crida('POST', '/enviar', { destinatari: 'b@example.test', assumpte: 'P', text: 'L' }, sessio)).status, 403);
  f.db.prepare('UPDATE clients SET active=1, api_key_hash=NULL').run();
  assert.equal((await f.crida('POST', '/clau', {}, sessio)).status, 403);
  assert.equal((await f.crida('POST', '/enviar', { destinatari: 'b@example.test', assumpte: 'P', text: 'L' }, sessio)).status, 403);
  assert.equal(f.revisa(['contrasenya', CORREU], 'una-contrasenya-nova').status, 0);
  assert.equal((await f.crida('GET', '/', {}, sessio)).cos.compte, null);
  assert.equal(f.revisa(['esborra', CORREU]).status, 0);
  assert.equal(f.db.prepare("SELECT count(*) n FROM clients WHERE usuari='antic'").get().n, 1);
});
// Una persona pot ser a dos grups, cap compte no veu l'agenda d'un altre i desar amb una versió vella dona 409.
test('comptes: agenda amb pertinença múltiple, aïllada per compte i sense trepitjar canvis', async t => {
  const f = await fixture(t), a = await f.alta(), b = await f.alta('altra@example.test', 'altre', 'altre@example.test');
  const agenda = { versio: 0, contactes: [{ id: 'p1', nom: 'Marta', correu: 'm@example.test' }, { id: 'p2', nom: '', correu: 'j@example.test' }], grups: [{ nom: 'Veïns', qui: ['p1', 'p2'] }, { nom: 'Junta', qui: ['p1'] }] };
  assert.deepEqual((await f.crida('PUT', '/agenda', agenda, a)).cos, { versio: 1 });
  assert.equal((await f.crida('PUT', '/agenda', agenda, a)).status, 409);
  const desada = (await f.crida('GET', '/agenda', {}, a)).cos;
  assert.deepEqual(desada.grups.map(g => [g.nom, g.qui.length]), [['Veïns', 2], ['Junta', 1]]);
  assert.deepEqual((await f.crida('GET', '/agenda', {}, b)).cos, { versio: 0, contactes: [], grups: [] });
  for (const dolenta of [{ ...agenda, contactes: [{ id: 1, nom: 'x', correu: 'dolent' }] }, { ...agenda, grups: [{ nom: 'G', qui: ['no-hi-es'] }] }, {}]) assert.equal((await f.crida('PUT', '/agenda', dolenta, a)).status, 400);
});
// 'incert' si es talla a mig enviar; 'dia' i 'camps' quan segur que no ha sortit.
test('comptes: distingeix el correu que no ha sortit del que no se sap', async t => {
  const f = await fixture(t, { transport: { async sendMail() { throw new Error('tallat'); } } }), sessio = await f.alta();
  const missatge = { destinatari: 'b@example.test', assumpte: 'Prova', text: 'Local' };
  assert.equal((await f.crida('POST', '/enviar', missatge, sessio)).cos.codi, 'incert');
  f.db.prepare('UPDATE clients SET daily_limit=1').run();
  assert.equal((await f.crida('POST', '/enviar', missatge, sessio)).cos.codi, 'dia');
  assert.equal((await f.crida('POST', '/enviar', { ...missatge, destinatari: 'a@b.c,d@e.f' }, sessio)).cos.codi, 'camps');
});

// ---- Base de dades ----
// Simula el servidor d'abans dels comptes i comprova que actualitzar-lo no perd res.
test('migració: esquema 2 ja desplegat -> comptes, amb còpia, dades intactes i repetible', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj2-comptes-')), filename = path.join(dir, 'clients.db');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  await migrate(filename);
  let db = openDb(filename);
  db.exec(`DROP TABLE verificacions; DROP TABLE grup_contactes; DROP TABLE grups; DROP TABLE contactes; DROP TABLE sessions; DROP TABLE comptes;
    INSERT INTO clients(usuari,hash,authorized_from,api_key_hash) VALUES('antic','hash-smtp','antic@example.test','hash-api');
    INSERT INTO api_usage VALUES('antic','2026-12-28',42);
    INSERT INTO smtp_admissions SELECT * FROM smtp_admissions;`);
  const abans = db.prepare('SELECT * FROM clients').all(); db.close();
  const copia = await migrate(filename); assert.ok(copia);
  const antiga = openDb(copia); assert.equal(antiga.prepare("SELECT count(*) n FROM sqlite_master WHERE name='comptes'").get().n, 0); antiga.close();
  assert.equal(await migrate(filename), null);
  db = openDb(filename);
  assert.deepEqual(db.prepare('SELECT * FROM clients').all(), abans);
  assert.equal(db.prepare('SELECT count FROM api_usage').get().count, 42);
  assert.equal(db.prepare('SELECT max(version) v FROM api_schema').get().v, 2);
  assert.equal(db.prepare('SELECT count(*) n FROM comptes').get().n, 0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok'); db.close();
});

// ---- Web en un navegador real ----
// El camí sencer d'una persona nova: alta, grup, enviament, límit diari, clau API i sortida.
test('portal: registre, sessió, grup, clau i sortida en un navegador real', async t => {
  const f = await fixture(t), browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  const entra = async () => { await page.locator('#e-correu').fill(CORREU); await page.locator('#e-clau').fill(CONTRASENYA); await page.locator('#form-entra button').click(); };
  await page.goto(f.base + '/#registre');
  for (const [id, v] of [['#r-nom', 'Persona Prova'], ['#r-correu', CORREU], ['#r-us', 'Avisos'], ['#r-clau', CONTRASENYA]]) await page.locator(id).fill(v);
  await page.locator('#form-registre button').click();
  await page.locator('#registre-msg[data-kind="success"]').waitFor();
  await page.goto(f.base + '/#panell');
  await entra(); await page.locator('#entra-msg[data-kind="warning"]').waitFor();
  await page.goto(f.base + '/#confirma-' + f.enllac()); await page.locator('#t-activa').waitFor();
  assert.equal(new URL(page.url()).hash, '#confirma');
  await page.locator('#c-clau').fill('no-es-la-meva'); await page.locator('#form-confirma button').click();
  await page.locator('#confirma-msg[data-kind="error"]').waitFor();
  await page.locator('#c-clau').fill(CONTRASENYA); await page.locator('#form-confirma button').click(); await page.locator('#t-panell').waitFor();
  assert.equal(await page.locator('#remitent').textContent(), 'avisos@example.test');
  assert.equal(await page.locator('#api-key').isVisible(), false);
  // Amb la sessió iniciada, res no convida a crear un compte ni a entrar, i sempre es pot tornar.
  for (const vista of ['inici', 'dev', 'panell', 'gent', 'historial']) {
    await page.goto(f.base + '/#' + vista); await page.locator('#menu-compte').waitFor();
    assert.equal(await page.locator('a[href="#registre"]:visible, a[href="#entra"]:visible').count(), 0, vista);
    if (vista !== 'inici') assert.equal(await page.locator('.torna:visible').getAttribute('href'), '#inici', vista);
  }
  await page.goto(f.base + '/#inici'); await page.locator('.hero a[href="#panell"]').click(); await page.locator('#t-panell').waitFor();
  // Un grup, amb text que sembla HTML: s'ha de veure tal com és.
  await page.goto(f.base + '/#gent');
  await page.locator('#g-nom').fill('<img src=x>'); await page.locator('#nou-grup button').click();
  await page.locator('#llista').fill('Marta Puig, marta@example.test\njoan@example.test');
  const desat = page.waitForResponse(r => r.request().method() === 'PUT' && r.request().postData().includes('joan'));
  await page.locator('#afegeix button').click(); assert.equal((await desat).status(), 200);
  await page.reload(); await page.locator('#grups button', { hasText: '<img src=x>' }).click();
  assert.equal(await page.locator('#persones li').count(), 2);
  await page.locator('#escriu-grup').click();
  await page.locator('#subject').fill('Avís'); await page.locator('#text').fill('Hola {{nom}}, demà no hi ha aigua.');
  // La vista prèvia d'un grup diu el grup, no el correu de la primera persona.
  assert.equal(await page.locator('#p-per').textContent(), 'Grup «<img src=x>» (2 persones)');
  assert.equal(await page.locator('#p-text').textContent(), 'Hola [nom], demà no hi ha aigua.');
  await page.locator('#send-form button[type="submit"]').click();
  await page.locator('#status[data-kind="success"]').waitFor();
  assert.deepEqual(f.correus().map(m => [m.to, m.text]), [['marta@example.test', 'Hola Marta Puig, demà no hi ha aigua.'], ['joan@example.test', 'Hola, demà no hi ha aigua.']]);
  // Límit a mig grup: s'atura, ho explica i només ofereix el que falta.
  f.db.prepare('UPDATE clients SET daily_limit=3').run();
  await page.locator('#send-form button[type="submit"]').click();
  await page.locator('#status[data-kind="warning"]').waitFor();
  assert.equal(f.correus().length, 3);
  assert.deepEqual(await page.locator('#status li b').allTextContents(), ['Enviat', 'No ha sortit']);
  f.db.prepare('UPDATE clients SET daily_limit=100').run();
  await page.locator('#status button').click(); await page.locator('#status[data-kind="success"]').waitFor();
  assert.equal(f.correus().length, 4); assert.equal(f.correus()[3].to, 'joan@example.test');
  // Clau API: es veu un sol cop i no queda a la pàgina ni al navegador.
  await page.goto(f.base + '/#dev'); await page.locator('#crea-clau').click(); await page.locator('#clau-nova').waitFor();
  const clau = await page.locator('#clau-text').textContent();
  assert.equal((await f.api(clau)).status, 200);
  await page.goto(f.base + '/#gent'); assert.equal(await page.locator('#clau-text').textContent(), '');
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length), 0);
  // Al mòbil, cap pantalla no s'ha de poder moure cap als costats.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const v of ['inici', 'dev', 'panell', 'gent']) {
    await page.goto(f.base + '/#' + v);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, v);
  }
  await page.locator('#surt').click(); await page.locator('#confirma-si').click();
  await page.locator('#nav-dins').waitFor({ state: 'hidden' });
  assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n, 0);
  await page.goto(f.base + '/#panell'); await page.locator('#t-entra').waitFor();
  assert.deepEqual(errors, []);
});
// Tres persones i la segona falla a mitges: s'atura, i el botó només torna a provar la tercera.
test('portal: si no se sap si ha sortit, s’atura i no ofereix repetir-lo', async t => {
  let crides = 0;
  const f = await fixture(t, { transport: { async sendMail(mail) { if (/Confirma/.test(mail.subject)) return { accepted: [mail.to] }; crides++; if (mail.to.startsWith('b@')) throw new Error('tallat'); return { accepted: [mail.to] }; } } }), sessio = await f.alta();
  await f.crida('PUT', '/agenda', { versio: 0, contactes: [{ id: 1, nom: 'A', correu: 'a@example.test' }, { id: 2, nom: 'B', correu: 'b@example.test' }, { id: 3, nom: 'C', correu: 'c@example.test' }], grups: [{ nom: 'G', qui: [1, 2, 3] }] }, sessio);
  const browser = await chromium.launch({ headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); page.setDefaultTimeout(8000);
  await page.goto(f.base + '/#entra');
  await page.locator('#e-correu').fill(CORREU); await page.locator('#e-clau').fill(CONTRASENYA); await page.locator('#form-entra button').click();
  await page.locator('#a-qui').selectOption({ label: 'G (3)' });
  await page.locator('#subject').fill('Avís'); await page.locator('#text').fill('Text');
  await page.locator('#send-form button[type="submit"]').click(); await page.locator('#status[data-kind="warning"]').waitFor();
  assert.equal(crides, 2);
  assert.deepEqual(await page.locator('#status li b').allTextContents(), ['Enviat', 'No se sap', 'No ha sortit']);
  await page.locator('#status button').click(); await page.locator('#status[data-kind="warning"] li:last-child b', { hasText: 'Enviat' }).waitFor();
  assert.equal(crides, 3);
  assert.deepEqual(await page.locator('#status li b').allTextContents(), ['Enviat', 'No se sap', 'Enviat']);
  assert.equal(await page.locator('#status button').count(), 0);
});
// Cada error diu què falla. A la portada, el sobre ha de quedar centrat a qualsevol amplada de pantalla.
test('portal: errors concrets, tornar enrere i sobre centrat sota cada dibuix', async t => {
  const f = await fixture(t), browser = await chromium.launch({ headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); page.setDefaultTimeout(8000);
  await page.goto(f.base + '/'); await page.locator('#nav-fora a[href="#entra"]').click();
  for (const [valor, diu] of [['', /Escriu un correu/], ['marta', /arrova/], ['marta@exemple', /\.cat/], ['a@b.cat, c@d.cat', /una sola/], ['marta@-x.cat', /no és vàlid/]]) {
    await page.locator('#e-correu').fill(valor); await page.locator('#form-entra button').click();
    assert.match(await page.locator('#e-correu-err').textContent(), diu);
  }
  await page.locator('#e-correu').fill(CORREU); assert.equal(await page.locator('#e-correu-err').textContent(), '');
  await page.locator('#v-entra .torna').click(); await page.locator('#t-hero').waitFor();
  await page.goBack(); await page.locator('#t-entra').waitFor(); await page.goBack(); await page.locator('#t-hero').waitFor();
  for (const width of [390, 800, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForFunction(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), sobre = r('#carter'), lloc = r('.lloc:nth-child(3)');
      return document.querySelector('#ruta').dataset.parada === '2' && Math.abs(sobre.left + sobre.width * 70 / 120 - lloc.left - lloc.width / 2) < 2;
    });
  }
});

// ---- Altes amb correu de confirmació ----
// Per activar un compte calen l'enllaç i la contrasenya. L'enllaç només serveix un cop.
test('altes: l’enllaç i la contrasenya creen un client propi amb límit de 50, un sol cop', async t => {
  let ara = Date.now(); const f = await fixture(t, { now: () => ara });
  f.db.prepare("INSERT INTO clients(usuari,authorized_from) VALUES('persona','x@example.test')").run();
  assert.equal((await f.registra()).status, 202);
  assert.equal(f.sent.length, 1); assert.equal(f.sent[0].to, CORREU); assert.ok(!f.sent[0].text.includes('Persona'));
  const token = f.enllac(), confirma = (tk, contrasenya = CONTRASENYA) => f.crida('POST', '/confirma', { token: tk, contrasenya });
  assert.equal(f.db.prepare("SELECT count(*) n FROM verificacions WHERE token_hash=?").get(keyHash(token)).n, 1);
  assert.equal((await confirma('x'.repeat(43))).cos.codi, 'enllac');
  assert.equal((await confirma(token, 'una-altra-contrasenya')).status, 401);
  const r = await confirma(token);
  assert.equal(r.status, 200); assert.match(r.galeta, /^__Host-sessio=/);
  assert.deepEqual({ ...f.db.prepare("SELECT k.usuari,k.authorized_from,k.daily_limit FROM comptes c JOIN clients k ON k.usuari=c.client").get() }, { usuari: 'persona-2', authorized_from: 'avisos@example.test', daily_limit: 50 });
  assert.equal((await confirma(token)).cos.codi, 'enllac');
  // Un compte actiu no es pot trepitjar tornant-lo a registrar.
  assert.equal((await f.crida('POST', '/registre', { correu: CORREU, nom: 'Altre Nom', us: 'Altre', contrasenya: 'contrasenya-intrusa' })).status, 202);
  assert.equal(f.sent.length, 1); assert.equal((await f.entra()).status, 200);
});
// Ningú no es pot quedar l'adreça d'un altre ni omplir-li la bústia d'enllaços. Suspendre el client de les altes les atura totes.
test('altes: enllaç caducat, l’última sol·licitud mana, límit d’enviaments i interruptor', async t => {
  let ara = Date.now(); const f = await fixture(t, { now: () => ara });
  const confirma = (token, contrasenya) => f.crida('POST', '/confirma', { token, contrasenya });
  await f.crida('POST', '/registre', { correu: CORREU, nom: 'Intrús Nom', us: 'U', contrasenya: 'contrasenya-intrusa' });
  const primer = f.enllac();
  await f.registra(); assert.equal(f.sent.length, 1); // massa seguit
  ara += 61000; await f.registra(); assert.equal(f.sent.length, 2);
  assert.equal((await confirma(primer, 'contrasenya-intrusa')).cos.codi, 'enllac');
  ara += 61000; assert.equal((await f.entra()).cos.codi, 'pendent'); assert.equal(f.sent.length, 3); // entrar reenvia l'enllaç
  ara += 61000; await f.registra(); assert.equal(f.sent.length, 3); // tres al dia per adreça
  ara += 25 * 3600000; assert.equal((await confirma(f.enllac(), CONTRASENYA)).cos.codi, 'enllac');
  await f.registra(); assert.equal(f.sent.length, 4);
  assert.equal((await confirma(f.enllac(), CONTRASENYA)).status, 200);
  f.db.prepare("UPDATE clients SET active=0 WHERE usuari='laremesa-altes'").run();
  assert.equal((await f.registra('altra@example.test')).status, 503); assert.equal(f.sent.length, 4);
});

// ---- Web en un navegador real: noms, recàrrega i salutació ----
// Primer la funció sola, amb casos difícils; després, a la pantalla d'escriure.
test('portal: {{nom}} surt bé amb qualsevol manera d’escriure’l i avisa si no pot', async t => {
  const { posaNom } = await import('../public/eines.js');
  for (const [text, nom, surt] of [['Hola {{nom}},', 'Bar $& Pep', 'Hola Bar $& Pep,'], ['{{ Nom }} {name} [nom] {{NOMBRE}}', 'Eva', 'Eva Eva Eva Eva'],
    ['Hola {{nom}}, demà', '', 'Hola, demà'], ['{{nom}}, demà\nAdeu {{name}}!', '', 'Demà\nAdeu!'], ['Preu : 3 € [nota]', '', 'Preu : 3 € [nota]']]) assert.equal(posaNom(text, nom), surt);
  const f = await fixture(t); await f.alta();
  const browser = await chromium.launch({ headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); page.setDefaultTimeout(8000);
  await page.goto(f.base + '/#entra');
  await page.locator('#e-correu').fill(CORREU); await page.locator('#e-clau').fill(CONTRASENYA); await page.locator('#form-entra button').click();
  await page.locator('#to').fill('b@example.test'); await page.locator('#subject').fill('Avís');
  await page.locator('#text').fill('Hola'); await page.locator('#posa-nom').click();
  assert.equal(await page.locator('#text').inputValue(), 'Hola {{nom}}');
  assert.match(await page.locator('#avis-nom').textContent(), /no té nom/);
  await page.locator('#text').fill('Hola {{cognom}}'); await page.locator('#send-form button[type="submit"]').click();
  assert.match(await page.locator('#text-err').textContent(), /\{\{cognom\}\}/); assert.equal(f.correus().length, 0);
  // Algú que era només un correu passa a tenir nom si es torna a afegir amb nom.
  await page.goto(f.base + '/#gent');
  for (const linia of ['b@example.test', 'Berta Mas, b@example.test']) { await page.locator('#llista').fill(linia); await page.locator('#afegeix button').click(); }
  assert.equal(await page.locator('#persones li').count(), 1);
  await page.goto(f.base + '/#panell'); await page.locator('#text').fill('Hola {{name}},');
  assert.equal(await page.locator('#p-text').textContent(), 'Hola Berta Mas,');
  await page.locator('#send-form button[type="submit"]').click(); await page.locator('#status[data-kind="success"]').waitFor();
  assert.equal(f.correus()[0].text, 'Hola Berta Mas,'); assert.match(await page.locator('#status').textContent(), /^Correu enviatJa va de camí\.$/);
});
// Amb la sessió oberta, recarregar no pot ensenyar ni un instant la web de qui no ha entrat.
test('portal: en recarregar no es veu la portada, saluda pel nom i demana els cognoms', async t => {
  const f = await fixture(t); await f.alta();
  const browser = await chromium.launch({ headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); page.setDefaultTimeout(8000);
  await page.goto(f.base + '/#registre'); await page.locator('#r-nom').fill('Persona'); await page.locator('#form-registre button').click();
  assert.match(await page.locator('#r-nom-err').textContent(), /cognom/);
  await page.goto(f.base + '/#entra');
  await page.locator('#e-correu').fill(CORREU); await page.locator('#e-clau').fill(CONTRASENYA); await page.locator('#form-entra button').click();
  await page.locator('#t-panell').waitFor(); assert.equal(await page.locator('#salutacio').textContent(), 'Hola, Persona');
  // Amb el servidor lent, apunta a cada fotograma si s'ha vist la portada o el botó d'entrar.
  await page.route('**/api/compte', async r => { await new Promise(ok => setTimeout(ok, 400)); await r.continue(); });
  await page.addInitScript(() => { window.vist = []; const mira = () => { for (const s of ['#v-inici', '#nav-fora', '#v-entra']) if (document.querySelector(s)?.checkVisibility({ visibilityProperty: true })) window.vist.push(s); requestAnimationFrame(mira); }; mira(); });
  await page.reload(); await page.locator('#t-panell').waitFor();
  assert.deepEqual(await page.evaluate(() => window.vist), []);
  assert.equal(await page.title(), 'La Remesa'); assert.equal((await fetch(f.base + '/icona.svg')).headers.get('content-type'), 'image/svg+xml');
});
// Posar la mateixa organització no dona accés a res de l'altra persona.
test('comptes: dues persones de la mateixa organització tenen comptes, clients i contactes separats', async t => {
  const f = await fixture(t), sessions = [];
  for (const [correu, nom] of [['marta@example.test', 'Marta Puig'], ['joan@example.test', 'Joan Serra']]) {
    assert.equal((await f.crida('POST', '/registre', { correu, nom, organitzacio: ' Comunitat Nou ', us: 'Avisos', contrasenya: CONTRASENYA })).status, 202);
    const r = await f.crida('POST', '/confirma', { token: f.enllac(), contrasenya: CONTRASENYA });
    assert.equal(r.cos.compte.nom, nom); assert.equal(r.cos.compte.organitzacio, 'Comunitat Nou'); sessions.push(r.galeta.split(';')[0]);
  }
  assert.deepEqual(f.db.prepare("SELECT client FROM comptes WHERE organitzacio='Comunitat Nou' ORDER BY client").all().map(c => c.client), ['joan', 'marta']);
  await f.crida('PUT', '/agenda', { versio: 0, contactes: [{ id: 1, nom: 'A', correu: 'a@example.test' }], grups: [] }, sessions[0]);
  assert.equal((await f.crida('GET', '/agenda', {}, sessions[1])).cos.contactes.length, 0);
});
// La columna de l'organització es va afegir més tard: els comptes antics la reben buida.
test('migració: un compte ja desplegat rep la columna organització sense perdre res', async t => {
  const f = await fixture(t); await f.alta();
  f.db.exec('ALTER TABLE comptes DROP COLUMN organitzacio');
  const abans = f.db.prepare('SELECT * FROM comptes').all(), filename = f.db.location();
  assert.ok(await migrate(filename)); assert.equal(await migrate(filename), null);
  assert.deepEqual({ ...f.db.prepare('SELECT * FROM comptes').get() }, { ...abans[0], organitzacio: '' });
});

// ---- Fitxers adjunts i historial ----
const FITXER = { nom: 'foto.jpg', contingut: Buffer.from('imatge de prova').toString('base64') };
const LOT = '11111111-1111-4111-8111-111111111111';
// Rebutja programes, noms amb trampa, contingut que no és base64 i més de 10 fitxers o de 5 MB.
test('adjunts: arriben sencers i es rebutgen els tipus, noms i mides que no toquen', async t => {
  const f = await fixture(t), sessio = await f.alta();
  const envia = adjunts => f.crida('POST', '/enviar', { destinatari: 'b@example.test', assumpte: 'Prova', text: 'Local', adjunts }, sessio);
  assert.equal((await envia([FITXER])).status, 200);
  const [rebut] = f.correus()[0].attachments;
  assert.equal(rebut.filename, 'foto.jpg'); assert.equal(Buffer.from(rebut.content, rebut.encoding).toString(), 'imatge de prova');
  assert.equal((await envia([])).status, 200);
  const gran = Buffer.alloc(2700 * 1024).toString('base64');
  for (const dolents of [[{ ...FITXER, nom: 'virus.exe' }], [{ ...FITXER, nom: '../foto.jpg' }], [{ ...FITXER, nom: 'foto\u202egpj.exe.jpg' }], [{ ...FITXER, contingut: 'no és base64!' }],
    [{ ...FITXER, contingut: '' }], [{ nom: 'foto.jpg', path: '/etc/passwd' }], Array(11).fill(FITXER), Array(2).fill({ nom: 'a.pdf', contingut: gran }), 'foto.jpg', [null]]) {
    assert.equal((await envia(dolents)).status, 400);
  }
  assert.equal((await envia([{ nom: 'a.pdf', contingut: gran }])).status, 200);
  // Sense sessió, una petició gran es rebutja sense llegir-la. A la resta de rutes el màxim continua sent petit.
  assert.equal((await f.crida('POST', '/enviar', { text: gran })).status, 401);
  assert.equal((await f.crida('PUT', '/agenda', { text: gran }, sessio)).status, 413);
});
// Un enviament a un grup és una sola entrada. Si es reintenta, s'actualitza en lloc de repetir-se.
test('historial: ajunta els grups, no repeteix en reintentar, és privat i no desa ni text ni fitxers', async t => {
  let ara = Date.now(); const f = await fixture(t, { now: () => ara }), sessio = await f.alta();
  const enviament = { lot: LOT, grup: 'Veïns', titol: 'Hola [nom]' };
  const envia = (destinatari, mes = {}) => f.crida('POST', '/enviar', { destinatari, assumpte: 'Hola Anna', text: 'text-secret', adjunts: [FITXER], enviament, ...mes }, sessio);
  const historial = async (s = sessio, pagina = 0) => (await f.crida('GET', '/historial?pagina=' + pagina, {}, s)).cos;
  f.db.prepare('UPDATE clients SET daily_limit=1').run();
  await envia('a@example.test'); assert.equal((await envia('b@example.test')).cos.codi, 'dia');
  assert.deepEqual((await historial()).enviaments.map(e => [e.assumpte, e.grup, e.adjunts, e.correus]),
    [['Hola [nom]', 'Veïns', ['foto.jpg'], [{ destinatari: 'a@example.test', codi: 'acceptat' }, { destinatari: 'b@example.test', codi: 'dia' }]]]);
  f.db.prepare('UPDATE clients SET daily_limit=100').run();
  await envia('b@example.test');
  assert.deepEqual((await historial()).enviaments[0].correus.map(c => c.codi), ['acceptat', 'acceptat']);
  assert.ok(!JSON.stringify(f.db.prepare('SELECT * FROM enviaments').all()).includes('secret'));
  assert.equal((await envia('c@example.test', { enviament: { lot: 'x' } })).status, 400);
  assert.equal((await envia('c@example.test', { text: '' })).status, 400);
  // El que s'envia amb la clau API també hi surt, el més nou primer.
  ara += 1000; const { clau } = (await f.crida('POST', '/clau', {}, sessio)).cos; assert.equal((await f.api(clau)).status, 200);
  assert.deepEqual((await historial()).enviaments.map(e => e.assumpte), ['Prova', 'Hola [nom]']);
  // Un altre compte no el veu, i sense sessió tampoc.
  const altre = await f.alta('altre@example.test', 'altre');
  assert.deepEqual(await historial(altre), { enviaments: [], mes: false });
  assert.equal((await f.crida('GET', '/historial')).status, 401);
  assert.equal((await f.crida('GET', '/historial?pagina=-1', {}, sessio)).status, 400);
  // Pàgines de 20, i al cap d'un any s'esborra.
  for (let i = 0; i < 20; i++) { ara += 1000; f.db.prepare("INSERT INTO enviaments VALUES(?,?,'z@example.test','Vell','','[]','acceptat',?)").run(CORREU, 'lot' + i, ara); }
  assert.deepEqual([(await historial()).enviaments.length, (await historial()).mes, (await historial(sessio, 1)).enviaments.length, (await historial(sessio, 1)).mes], [20, true, 2, false]);
  ara += 366 * 86400000; const nova = (await f.entra()).sessio;
  await f.crida('POST', '/enviar', { destinatari: 'a@example.test', assumpte: 'Nou', text: 'x' }, nova);
  assert.deepEqual((await historial(nova)).enviaments.map(e => e.assumpte), ['Nou']);
  // Si l'historial falla, el correu ha sortit igualment i no s'ha de dir el contrari.
  f.db.exec('DROP TABLE enviaments');
  assert.equal((await f.crida('POST', '/enviar', { destinatari: 'a@example.test', assumpte: 'Nou', text: 'x' }, nova)).cos.codi, 'acceptat');
});
// El camí sencer d'un correu amb fitxers, des de triar-los fins a veure'ls a l'historial.
test('portal: adjunta una foto gran reduïda, l’envia a un grup i surt a l’historial', async t => {
  const f = await fixture(t); await f.alta();
  const browser = await chromium.launch({ headless: true }); t.after(() => browser.close());
  const page = await browser.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(f.base + '/#entra');
  await page.locator('#e-correu').fill(CORREU); await page.locator('#e-clau').fill(CONTRASENYA); await page.locator('#form-entra button').click();
  await page.locator('#menu-compte a[href="#historial"]').click();
  await page.locator('#avis-historial', { hasText: 'Encara no has enviat' }).waitFor();
  await page.goto(f.base + '/#gent');
  await page.locator('#g-nom').fill('Universitat'); await page.locator('#nou-grup button').click();
  await page.locator('#llista').fill('Anna, anna@example.test\nBiel, biel@example.test'); await page.locator('#afegeix button').click();
  await page.locator('#escriu-grup').click();
  await page.locator('#subject').fill('Festa, {{nom}}'); await page.locator('#text').fill('Us hi esperem.');
  // Una foto de soroll de 2400 x 1800: pesa molt més que el màxim si no es redueix.
  const foto = Buffer.from(await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1800 }), g = c.getContext('2d'), d = g.createImageData(2400, 1800);
    for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
    g.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  assert.ok(foto.length > 5 * 1024 * 1024);
  await page.locator('#fitxers').setInputFiles([{ name: 'festa.png', mimeType: 'image/png', buffer: foto }, { name: 'programa.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }, { name: 'joc.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }]);
  await page.locator('#adjunts li').nth(1).waitFor();
  assert.deepEqual(await page.locator('#p-adjunts li').allTextContents(), ['festa.jpg', 'programa.pdf']);
  assert.match(await page.locator('#fitxers-err').textContent(), /joc\.exe/);
  await page.locator('#send-form button[type="submit"]').click(); await page.locator('#status[data-kind="success"]').waitFor();
  assert.deepEqual(f.correus().map(m => [m.to, m.subject, m.attachments.map(a => a.filename)]), [['anna@example.test', 'Festa, Anna', ['festa.jpg', 'programa.pdf']], ['biel@example.test', 'Festa, Biel', ['festa.jpg', 'programa.pdf']]]);
  assert.deepEqual([...Buffer.from(f.correus()[0].attachments[0].content, 'base64').subarray(0, 2)], [0xff, 0xd8]);
  await page.locator('#menu-compte a[href="#historial"]').click();
  await page.locator('#enviaments > li').waitFor();
  assert.match(await page.locator('#enviaments').textContent(), /Festa, \[nom\]Enviats totsPer a Grup «Universitat» \(2 persones\).*festa\.jpg, programa\.pdf.*Anna \(anna@example\.test\)Enviat/);
  // En tancar la sessió no queda res a la pàgina.
  await page.locator('#surt').click(); await page.locator('#confirma-si').click(); await page.locator('#v-inici').waitFor();
  assert.equal(await page.locator('#enviaments li, #adjunts li').count(), 0);
  assert.deepEqual(errors, []);
});
