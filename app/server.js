'use strict';
// Servidor web: l'API pública, els comptes del portal i els fitxers de public/.
const express = require('express');
const path = require('node:path');
const { openDb, keyHash } = require('./db');
const policy = require('../base-haraka/plugins/client_policy');
const { validMessage, mailbox } = require('./validation');
const { createTransport } = require('./smtp');
const { createAccounts } = require('./comptes');
const { apunta } = require('./historial');

// Una petició amb 5 MB de fitxers n'ocupa uns 7, perquè van en base64. nginx té el mateix màxim.
const PETICIO_AMB_FITXERS = '8mb';
const POLITICA_CONTINGUT = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

// L'esquema 2 és el que comparteixen aquesta web i Haraka.
function comprovaEsquema(db) {
  if (db.prepare('SELECT max(version) version FROM api_schema').get().version < 2) throw new Error();
}

// Segons que falten fins a mitjanit (UTC), quan el límit diari torna a zero.
function segonsFinsDema(date) {
  const dema = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return Math.ceil((dema - date.getTime()) / 1000);
}

// Crea la web. Els tests hi passen una base de dades, un correu i un rellotge falsos.
function createApp({ db, transport, requestLimit = 30, now = Date.now, portal = 'https://laremesa.es', remitent = 'avisos@laremesa.es' }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback'); // nginx és a la mateixa màquina i diu la IP real

  // Capçaleres de seguretat a totes les respostes.
  app.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': POLITICA_CONTINGUT });
    next();
  });

  // Diu si la web funciona i pot llegir la base de dades. L'utilitza deploy.sh.
  app.get('/api/salut', (req, res) => {
    try {
      comprovaEsquema(db);
      db.prepare('SELECT token_hash FROM smtp_admissions LIMIT 1').get();
      res.json({ estat: 'ok' });
    } catch { res.status(503).json({ error: 'Servei no disponible.' }); }
  });

  // Límit per minut: compta les peticions de cada IP o client. Cada minut s'esborren els comptadors vells.
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const time = now();
    for (const [key, b] of buckets) if (b.until <= time) buckets.delete(key);
  }, 60000);
  cleanup.unref();
  app.locals.dispose = () => clearInterval(cleanup);

  // Suma una petició i retorna true si ja s'ha passat del màxim.
  function limited(key, max = requestLimit) {
    const time = now();
    let b = buckets.get(key);
    if (!b || b.until <= time) {
      if (buckets.size >= 10000) return true;
      b = { count: 0, until: time + 60000 };
      buckets.set(key, b);
    }
    return ++b.count > max;
  }
  // Resposta quan s'ha passat del límit per minut.
  const massa = res => res.set('Retry-After', '60').status(429).json({ error: 'Massa peticions. Torna-ho a provar més tard.' });

  // Un sol camí d'enviament per a la clau API i per al portal. 'codi' distingeix si el correu pot haver sortit.
  async function deliver(client, body) {
    if (!validMessage(body)) return { status: 400, codi: 'camps', error: 'Revisa destinatari, assumpte i text.' };
    if (body.remitent !== undefined && body.remitent !== client.authorized_from) return { status: 403, codi: 'compte', error: 'Remitent no autoritzat.' };

    // Compta el correu al límit diari i demana un permís d'un sol ús per a Haraka.
    const date = new Date(now());
    let token;
    try {
      token = policy.issue(db, { channel: 'api', user: client.usuari, credential: client.api_key_hash },
        client.authorized_from, body.destinatari, date.getTime());
    } catch (error) {
      if (!(error instanceof policy.PolicyError)) return { status: 503, codi: 'servei', error: 'Servei no disponible.' };
      if (error.status !== 429) return { status: 403, codi: 'compte', error: 'Client no autoritzat.' };
      return { status: 429, codi: 'dia', retry: segonsFinsDema(date), error: 'Límit diari assolit.' };
    }

    // Envia amb aquest permís. Si falla aquí no sabem si ha sortit: 'incert'.
    try {
      const result = await transport.sendMail({ from: client.authorized_from, to: body.destinatari,
        auth: { user: policy.GRANT_USER, pass: token },
        envelope: { from: client.authorized_from, to: [body.destinatari] }, subject: body.assumpte, text: body.text,
        attachments: (body.adjunts || []).map(a => ({ filename: a.nom, content: a.contingut, encoding: 'base64' })) });
      if (!result.accepted?.length) throw new Error('Not accepted');
      return { status: 200, codi: 'acceptat' };
    } catch { return { status: 503, codi: 'incert', error: 'No s’ha pogut confirmar l’acceptació SMTP. No repeteixis automàticament l’enviament.' }; }
  }

  // Ruta per a webs externes. Comprova, per ordre: IP, clau API, client actiu i límit del client.
  app.post('/api/enviar', (req, res, next) => {
    if (limited('ip:' + req.ip)) return massa(res);
    const match = /^Bearer (proj2_[A-Za-z0-9_-]{43})$/.exec(req.get('authorization') || '');
    const client = match && db.prepare('SELECT usuari,active,authorized_from,api_key_hash FROM clients WHERE api_key_hash=?').get(keyHash(match[1]));
    if (!client) return res.status(401).json({ error: 'API key invàlida.' });
    if (!client.active || !mailbox(client.authorized_from)) return res.status(403).json({ error: 'Client no autoritzat.' });
    if (limited('client:' + client.usuari)) return massa(res);
    res.locals.client = client;
    next();
  }, express.json({ limit: PETICIO_AMB_FITXERS, strict: true }), async (req, res) => {
    const result = await deliver(res.locals.client, req.body);
    // A l'historial, només els que han sortit o potser han sortit.
    if (['acceptat', 'incert'].includes(result.codi)) apunta(db, res.locals.client.usuari, req.body, result.codi, now());
    if (result.retry) res.set('Retry-After', String(result.retry));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({ estat: 'acceptat', missatge: 'Missatge acceptat pel servidor SMTP. El lliurament encara no està confirmat.' });
  });

  app.use('/api/compte', createAccounts({ db, limited, deliver, now, portal, remitent, midaPeticio: PETICIO_AMB_FITXERS }));
  app.use(express.static(path.join(__dirname, 'public'), { etag: false, index: 'index.html' }));
  app.use((req, res) => res.status(404).json({ error: 'Recurs inexistent.' }));

  // Errors: petició massa gran, JSON mal escrit o qualsevol altra cosa. (Express demana els quatre paràmetres.)
  app.use((error, req, res, next) => {
    let status = 503;
    if (error.type === 'entity.too.large') status = 413;
    else if (error instanceof SyntaxError) status = 400;
    res.status(status).json({ error: 'Petició no processada.' });
  });
  return app;
}

// Només quan s'executa «node server.js»; els tests fan servir createApp directament.
if (require.main === module) {
  let db;
  try {
    db = openDb();
    comprovaEsquema(db);
    const transport = createTransport();
    const app = createApp({ db, transport });
    const server = app.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log('PROJ2 API preparada a localhost.'));
    server.on('error', () => { console.error('No s’ha pogut iniciar l’API.'); process.exit(1); });
    // En aturar el servei, acaba les peticions en curs. Si triga més de 20 segons, tanca igualment.
    const atura = () => {
      server.close(() => { transport.close(); db.close(); process.exit(0); });
      setTimeout(() => process.exit(1), 20000).unref();
    };
    process.on('SIGINT', atura);
    process.on('SIGTERM', atura);
  } catch {
    db?.close();
    console.error('No s’ha pogut iniciar: comprova migració i configuració privada.');
    process.exitCode = 1;
  }
}
module.exports = { createApp };
