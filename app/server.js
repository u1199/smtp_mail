'use strict';
const express = require('express');
const path = require('node:path');
const { openDb, keyHash } = require('./db');
const policy = require('../base-haraka/plugins/client_policy');
const { validMessage, mailbox } = require('./validation');
const { createTransport } = require('./smtp');
function createApp({ db, transport, requestLimit = 30, now = Date.now }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" });
    next();
  });
  app.get('/api/salut', (req, res) => {
    try { if (db.prepare('SELECT max(version) version FROM api_schema').get().version < 2) throw new Error(); db.prepare('SELECT token_hash FROM smtp_admissions LIMIT 1').get(); res.json({ estat: 'ok' }); }
    catch { res.status(503).json({ error: 'Servei no disponible.' }); }
  });
  const buckets = new Map();
  const cleanup = setInterval(() => { const time = now(); for (const [key, b] of buckets) if (b.until <= time) buckets.delete(key); }, 60000);
  cleanup.unref();
  app.locals.dispose = () => clearInterval(cleanup);
  function limited(key) {
    const time = now(); let b = buckets.get(key);
    if (!b || b.until <= time) {
      if (buckets.size >= 10000) return true;
      b = { count: 0, until: time + 60000 }; buckets.set(key, b);
    }
    return ++b.count > requestLimit;
  }
  app.post('/api/enviar', (req, res, next) => {
    if (limited('ip:' + req.ip)) return res.set('Retry-After', '60').status(429).json({ error: 'Massa peticions. Torna-ho a provar més tard.' });
    const match = /^Bearer (proj2_[A-Za-z0-9_-]{43})$/.exec(req.get('authorization') || '');
    const client = match && db.prepare('SELECT usuari,active,authorized_from,api_key_hash FROM clients WHERE api_key_hash=?').get(keyHash(match[1]));
    if (!client) return res.status(401).json({ error: 'API key invàlida.' });
    if (!client.active || !mailbox(client.authorized_from)) return res.status(403).json({ error: 'Client no autoritzat.' });
    if (limited('client:' + client.usuari)) return res.set('Retry-After', '60').status(429).json({ error: 'Massa peticions. Torna-ho a provar més tard.' });
    res.locals.client = client; next();
  }, express.json({ limit: '128kb', strict: true }), async (req, res) => {
    const client = res.locals.client;
    if (!validMessage(req.body)) return res.status(400).json({ error: 'Revisa destinatari, assumpte i text.' });
    if (req.body.remitent !== undefined && req.body.remitent !== client.authorized_from) return res.status(403).json({ error: 'Remitent no autoritzat.' });
    const date = new Date(now());
    let token;
    try {
      token = policy.issue(db, { channel: 'api', user: client.usuari, credential: client.api_key_hash },
        client.authorized_from, req.body.destinatari, date.getTime());
    } catch (error) {
      if (!(error instanceof policy.PolicyError)) return res.status(503).json({ error: 'Servei no disponible.' });
      if (error.status !== 429) return res.status(403).json({ error: 'Client no autoritzat.' });
      const retry = Math.ceil((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1) - date.getTime()) / 1000);
      return res.set('Retry-After', String(retry)).status(429).json({ error: 'Límit diari assolit.' });
    }
    try {
      const result = await transport.sendMail({ from: client.authorized_from, to: req.body.destinatari,
        auth: { user: policy.GRANT_USER, pass: token },
        envelope: { from: client.authorized_from, to: [req.body.destinatari] }, subject: req.body.assumpte, text: req.body.text });
      if (!result.accepted?.length) throw new Error('Not accepted');
      res.json({ estat: 'acceptat', missatge: 'Missatge acceptat pel servidor SMTP. El lliurament encara no està confirmat.' });
    } catch { res.status(503).json({ error: 'No s’ha pogut confirmar l’acceptació SMTP. No repeteixis automàticament l’enviament.' }); }
  });
  app.use(express.static(path.join(__dirname, 'public'), { etag: false, index: 'index.html' }));
  app.use((req, res) => res.status(404).json({ error: 'Recurs inexistent.' }));
  app.use((error, req, res, next) => { res.status(error.type === 'entity.too.large' ? 413 : error instanceof SyntaxError ? 400 : 503).json({ error: 'Petició no processada.' }); });
  return app;
}
if (require.main === module) {
  let db;
  try {
    db = openDb(); if (db.prepare('SELECT max(version) version FROM api_schema').get().version < 2) throw new Error();
    const transport = createTransport(); const app = createApp({ db, transport });
    const server = app.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log('PROJ2 API preparada a localhost.'));
    server.on('error', () => { console.error('No s’ha pogut iniciar l’API.'); process.exit(1); });
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(() => { transport.close(); db.close(); process.exit(0); }); setTimeout(() => process.exit(1), 20000).unref(); });
  } catch { db?.close(); console.error('No s’ha pogut iniciar: comprova migració i configuració privada.'); process.exitCode = 1; }
}
module.exports = { createApp };
