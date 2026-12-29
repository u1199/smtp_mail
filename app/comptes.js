'use strict';
// Comptes del portal: registre, sessió, clau API, agenda, enviament i historial. Cada compte aprovat s'enllaça amb una fila de clients.
const express = require('express');
const { randomBytes } = require('node:crypto');
const { keyHash, newKey, passwordHash, passwordMatches } = require('./db');
const { atomic, GRANT_USER } = require('../base-haraka/plugins/client_policy');
const { mailbox } = require('./validation');
const { enviamentValid, apunta, llegeix } = require('./historial');

const MINUT = 60000, DIA = 24 * 60 * MINUT;
const COOKIE = '__Host-sessio';
const OPCIONS_COOKIE = { path: '/', httpOnly: true, secure: true, sameSite: 'strict' };
const DURADA_SESSIO = 8 * 60 * MINUT;
// Màxims, perquè ningú no pugui omplir la base de dades.
const MAX_PENDENTS = 500, MAX_CONTACTES = 500, MAX_GRUPS = 100;
const LIMIT_NOU = 50; // correus al dia d'un compte nou
// Client propi del portal per als correus de confirmació. El seu límit diari també limita les altes; si se suspèn, no n'hi ha cap més.
const CLIENT_ALTES = 'laremesa-altes', ALTES_DIA = 30, MAX_REENVIAMENTS = 3;
// Si el correu no existeix, la contrasenya es compara amb aquest hash: així la resposta triga el mateix.
const HASH_FALS = passwordHash(randomBytes(16).toString('hex'));

const CONTRASENYA_DOLENTA = { error: 'El correu o la contrasenya no són correctes.' };

// Text d'una sola línia, amb llargada mínima i màxima.
function text(v, max, min = 1) {
  return typeof v === 'string' && v.trim().length >= min && v.length <= max && !/[\r\n\x00]/.test(v);
}

// Dades del formulari d'alta. L'organització és l'única opcional.
function registreValid({ correu, nom, organitzacio = '', us, contrasenya }) {
  const teCognoms = /\S\s+\S/;
  return mailbox(correu) && text(nom, 120) && teCognoms.test(nom) &&
    text(organitzacio, 120, 0) && text(us, 300) && text(contrasenya, 200, 12);
}

// Comprova l'agenda sencera abans de desar-la.
function agendaValida({ versio, contactes, grups }) {
  if (!Number.isInteger(versio) || !Array.isArray(contactes) || !Array.isArray(grups)) return false;
  if (contactes.length > MAX_CONTACTES || grups.length > MAX_GRUPS) return false;

  const unics = llista => new Set(llista).size === llista.length;
  const contacteOk = c => c && ['string', 'number'].includes(typeof c.id) && (c.nom === '' || text(c.nom, 80)) && mailbox(c.correu);
  const grupOk = g => g && text(g.nom, 60) && Array.isArray(g.qui) && unics(g.qui);
  if (!contactes.every(contacteOk) || !grups.every(grupOk)) return false;

  // Res repetit, i cada grup només pot tenir contactes que existeixen.
  const ids = new Set(contactes.map(c => c.id));
  return ids.size === contactes.length &&
    unics(contactes.map(c => c.correu.toLowerCase())) &&
    unics(grups.map(g => g.nom.trim().toLowerCase())) &&
    grups.every(g => g.qui.every(id => ids.has(id)));
}

// El que el navegador pot saber del compte. Mai el hash ni la clau.
function perfil(c) {
  return { correu: c.correu, nom: c.nom, organitzacio: c.organitzacio, remitent: c.authorized_from,
    actiu: Boolean(c.active), clau: Boolean(c.clau_visible && c.api_key_hash) };
}

// Treu el codi de sessió de la capçalera Cookie.
function llegeixToken(req) {
  const trobat = new RegExp(`(?:^|; )${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(req.get('cookie') || '');
  return trobat?.[1];
}

// Totes les rutes de /api/compte. 'limited' i 'deliver' venen de server.js: el límit i l'enviament són els mateixos que els de l'API.
function createAccounts({ db, limited, deliver, now, portal, remitent, midaPeticio }) {
  const router = express.Router();
  // Resposta quan hi ha massa peticions seguides.
  const massa = res => res.set('Retry-After', '60').status(429).json({ codi: 'minut', error: 'Massa peticions. Torna-ho a provar més tard.' });

  router.use((req, res, next) => {
    if (limited('portal:' + req.ip, 240)) return massa(res);
    // Exigir JSON (a més de SameSite=Strict) impedeix que un formulari d'una altra web actuï amb la sessió.
    if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'Cal enviar JSON.' });
    next();
  });
  // Les peticions grans, amb fitxers, només es llegeixen a /enviar i amb la sessió ja comprovada.
  const llegeixJson = express.json({ limit: '128kb', strict: true });
  router.use((req, res, next) => {
    if (req.path === '/enviar') return next();
    llegeixJson(req, res, next);
  });

  /* ---------- registre i confirmació ---------- */

  // Com a màxim 3 enllaços al dia per adreça i un per minut, perquè ningú no pugui omplir la bústia d'un altre.
  function potEnviar(correu) {
    const v = db.prepare('SELECT * FROM verificacions WHERE compte=?').get(correu);
    if (!v || v.expira < now()) return true;
    return v.enviats < MAX_REENVIAMENTS && v.darrer + MINUT <= now();
  }

  // Crea un enllaç nou (l'anterior deixa de servir) i l'envia. Retorna true si el correu ha sortit.
  async function enviaEnllac(correu) {
    const token = randomBytes(32).toString('base64url'), ara = now();
    db.prepare(`INSERT INTO verificacions VALUES(?,?,?,1,?) ON CONFLICT(compte) DO UPDATE SET token_hash=excluded.token_hash,
      enviats=CASE WHEN expira < excluded.darrer THEN 1 ELSE enviats+1 END, expira=excluded.expira, darrer=excluded.darrer`).run(correu, keyHash(token), ara + DIA, ara);
    db.prepare('INSERT OR IGNORE INTO clients(usuari,authorized_from,api_key_hash,daily_limit) VALUES(?,?,?,?)').run(CLIENT_ALTES, remitent, keyHash(newKey()), ALTES_DIA);
    const client = db.prepare('SELECT usuari,authorized_from,api_key_hash FROM clients WHERE usuari=?').get(CLIENT_ALTES);
    // Sense el nom ni cap altra dada del formulari: aquest correu pot anar a algú que no s'ha registrat.
    const r = await deliver(client, { destinatari: correu, assumpte: 'Confirma el teu compte de La Remesa',
      text: `Hola,\n\nPer activar el compte, obre aquest enllaç i escriu-hi la teva contrasenya:\n\n${portal}/#confirma-${token}\n\nL’enllaç serveix durant 24 hores. Si no has creat cap compte, no cal que facis res.\n\nLa Remesa` });
    return r.codi === 'acceptat';
  }

  // Nom de client llegible a partir del correu: marta@exemple.cat -> marta, marta-2...
  function nomClient(correu) {
    const base = correu.split('@')[0].replace(/[^a-z0-9_.-]/g, '-').slice(0, 40);
    const ocupat = nom => nom === GRANT_USER || nom === CLIENT_ALTES ||
      db.prepare('SELECT 1 FROM clients WHERE usuari=? UNION SELECT 1 FROM smtp_internal WHERE usuari=?').get(nom, nom);
    let nom = base;
    for (let n = 2; ocupat(nom); n++) nom = `${base}-${n}`;
    return nom;
  }

  // Desa el compte com a pendent i envia l'enllaç. Encara no es pot entrar.
  router.post('/registre', async (req, res) => {
    if (limited('registre:' + req.ip, 5)) return massa(res);
    if (!registreValid(req.body)) return res.status(400).json({ error: 'Revisa les dades del formulari.' });
    const { correu, nom, organitzacio = '', us, contrasenya } = req.body;

    // Fora les sol·licituds de fa més de 7 dies que ningú no ha confirmat.
    db.prepare('DELETE FROM comptes WHERE client IS NULL AND creat < ?').run(now() - 7 * DIA);
    const pendents = db.prepare('SELECT count(*) n FROM comptes WHERE client IS NULL').get().n;
    if (pendents >= MAX_PENDENTS) return res.status(503).json({ error: 'Ara no podem rebre més sol·licituds.' });

    // La mateixa resposta tant si el correu ja té compte com si no.
    const id = correu.toLowerCase(), hash = passwordHash(contrasenya);
    const compte = db.prepare('SELECT client FROM comptes WHERE correu=?').get(id);
    if (!compte?.client && potEnviar(id)) {
      // Mentre no s'ha confirmat, val l'última sol·licitud: el primer que escriu una adreça no se la pot quedar.
      db.prepare(`INSERT INTO comptes(correu,nom,organitzacio,us,hash,creat) VALUES(?,?,?,?,?,?)
        ON CONFLICT(correu) DO UPDATE SET nom=excluded.nom, organitzacio=excluded.organitzacio, us=excluded.us, hash=excluded.hash, creat=excluded.creat`).run(id, nom.trim(), organitzacio.trim(), us.trim(), hash, now());
      if (!await enviaEnllac(id)) return res.status(503).json({ error: 'Ara no podem enviar el correu de confirmació.' });
    }
    res.status(202).json({ estat: 'pendent' });
  });

  // Crea el client i obre la sessió. Demana l'enllaç i també la contrasenya: així no es pot activar un compte que ha creat algú altre amb la teva adreça.
  router.post('/confirma', (req, res) => {
    if (limited('confirma:' + req.ip, 10)) return massa(res);
    const { token, contrasenya } = req.body;
    if (typeof token !== 'string' || typeof contrasenya !== 'string' || contrasenya.length > 200) return res.status(400).json({ codi: 'enllac', error: 'L’enllaç no és vàlid.' });
    const compte = db.prepare(`SELECT c.* FROM verificacions v JOIN comptes c ON c.correu=v.compte
      WHERE v.token_hash=? AND v.expira >= ? AND c.client IS NULL`).get(keyHash(token), now());
    if (!compte) return res.status(400).json({ codi: 'enllac', error: 'L’enllaç ha caducat o ja s’ha fet servir.' });
    if (!passwordMatches(contrasenya, compte.hash)) return res.status(401).json({ error: 'La contrasenya no és correcta.' });
    // Tot o res: client nou, compte activat i enllaç gastat.
    atomic(db, () => {
      const client = nomClient(compte.correu);
      db.prepare('INSERT INTO clients(usuari,authorized_from,api_key_hash,daily_limit) VALUES(?,?,?,?)').run(client, remitent, keyHash(newKey()), LIMIT_NOU);
      db.prepare('UPDATE comptes SET client=?, clau_visible=0 WHERE correu=?').run(client, compte.correu);
      db.prepare('DELETE FROM verificacions WHERE compte=?').run(compte.correu);
    });
    obreSessio(res, compte.correu);
  });

  /* ---------- sessió ---------- */

  // Busca el compte d'una sessió que no ha caducat, amb les dades del seu client.
  function compteDeSessio(token) {
    if (!token) return undefined;
    return db.prepare(`SELECT c.*, k.active, k.authorized_from, k.api_key_hash FROM sessions s
      JOIN comptes c ON c.correu=s.compte JOIN clients k ON k.usuari=c.client WHERE s.token_hash=? AND s.expira >= ?`).get(keyHash(token), now());
  }

  // El navegador rep el codi en una galeta; aquí només se'n guarda el hash.
  function obreSessio(res, id) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expira < ?').run(now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(keyHash(token), id, now() + DURADA_SESSIO);
    res.cookie(COOKIE, token, { ...OPCIONS_COOKIE, maxAge: DURADA_SESSIO });
    res.json({ compte: perfil(compteDeSessio(token)) });
  }

  // Inicia la sessió. L'error és el mateix si falla el correu o la contrasenya.
  router.post('/sessio', async (req, res) => {
    const { correu, contrasenya } = req.body;
    if (!mailbox(correu) || typeof contrasenya !== 'string' || contrasenya.length > 200) return res.status(401).json(CONTRASENYA_DOLENTA);
    const id = correu.toLowerCase();
    if (limited('entra:' + req.ip, 10) || limited('entra:' + id, 10)) return massa(res);

    const compte = db.prepare('SELECT * FROM comptes WHERE correu=?').get(id);
    const correcta = passwordMatches(contrasenya, compte?.hash || HASH_FALS);
    if (!compte || !correcta) return res.status(401).json(CONTRASENYA_DOLENTA);
    if (!compte.client) {
      if (potEnviar(id)) await enviaEnllac(id); // l'enllaç anterior pot haver caducat o no haver arribat
      return res.status(403).json({ codi: 'pendent', error: 'Falta confirmar el correu.' });
    }
    obreSessio(res, id);
  });

  // Diu qui ha entrat, o null si no hi ha sessió.
  router.get('/', (req, res) => {
    const compte = compteDeSessio(llegeixToken(req));
    if (!compte) return res.json({ compte: null });
    res.json({ compte: perfil(compte) });
  });

  // Tanca la sessió.
  router.delete('/sessio', (req, res) => {
    const token = llegeixToken(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(keyHash(token));
    res.clearCookie(COOKIE, OPCIONS_COOKIE).json({ compte: null });
  });

  // A partir d'aquí cal haver iniciat la sessió.
  router.use((req, res, next) => {
    res.locals.compte = compteDeSessio(llegeixToken(req));
    if (!res.locals.compte) return res.status(401).json({ codi: 'sessio', error: 'La sessió ha caducat.' });
    next();
  });

  /* ---------- clau API ---------- */

  // Posa una clau nova al client i la retorna. Retorna null si el compte no en pot gestionar.
  function canviaClau(compte, visible) {
    if (!compte.active || !compte.api_key_hash) return null;
    const clau = newKey();
    // Els dos canvis van junts: la clau i si l'usuari l'ha de veure com a activa.
    atomic(db, () => {
      db.prepare('UPDATE clients SET api_key_hash=? WHERE usuari=?').run(keyHash(clau), compte.client);
      db.prepare('UPDATE comptes SET clau_visible=? WHERE correu=?').run(visible, compte.correu);
    });
    return clau;
  }
  const senseClau = res => res.status(403).json({ codi: 'compte', error: 'Aquest compte no pot gestionar claus. Parla amb l’operador.' });

  // Crea una clau. Només es pot veure en aquesta resposta: després ja no es pot recuperar.
  router.post('/clau', (req, res) => {
    const clau = canviaClau(res.locals.compte, 1);
    if (!clau) return senseClau(res);
    res.json({ clau });
  });
  // Anul·lar-la vol dir posar-ne una d'aleatòria que ningú no coneix: el portal necessita que n'hi hagi una.
  router.delete('/clau', (req, res) => {
    if (!canviaClau(res.locals.compte, 0)) return senseClau(res);
    res.json({ estat: 'anullada' });
  });

  /* ---------- agenda ---------- */

  // Contactes i grups del compte, amb la versió que caldrà retornar per desar-los.
  router.get('/agenda', (req, res) => {
    const { correu, versio } = res.locals.compte;
    const contactes = db.prepare('SELECT id,nom,correu FROM contactes WHERE compte=? ORDER BY id').all(correu);
    const membres = db.prepare('SELECT contacte FROM grup_contactes WHERE grup=?');
    const grups = db.prepare('SELECT id,nom FROM grups WHERE compte=? ORDER BY id').all(correu)
      .map(g => ({ nom: g.nom, qui: membres.all(g.id).map(m => m.contacte) }));
    res.json({ versio, contactes, grups });
  });

  // Desa l'agenda sencera. La versió evita que dues pestanyes es trepitgin els canvis.
  router.put('/agenda', (req, res) => {
    if (!agendaValida(req.body)) return res.status(400).json({ error: 'Revisa els contactes i els grups.' });
    const { correu } = res.locals.compte, { versio, contactes, grups } = req.body;
    // Si la versió no és la mateixa, una altra pestanya ha desat abans: no toca res. Si ho és, substitueix l'agenda sencera.
    const desada = atomic(db, () => {
      if (!db.prepare('UPDATE comptes SET versio=versio+1 WHERE correu=? AND versio=?').run(correu, versio).changes) return false;
      db.prepare('DELETE FROM grups WHERE compte=?').run(correu);
      db.prepare('DELETE FROM contactes WHERE compte=?').run(correu);
      const nouContacte = db.prepare('INSERT INTO contactes(compte,nom,correu) VALUES(?,?,?)');
      const nouGrup = db.prepare('INSERT INTO grups(compte,nom) VALUES(?,?)');
      const nouMembre = db.prepare('INSERT INTO grup_contactes VALUES(?,?)');
      // Relaciona l'id que envia el navegador amb el que posa la base de dades.
      const ids = new Map();
      for (const c of contactes) ids.set(c.id, nouContacte.run(correu, c.nom.trim(), c.correu).lastInsertRowid);
      for (const g of grups) {
        const grup = nouGrup.run(correu, g.nom.trim()).lastInsertRowid;
        for (const id of g.qui) nouMembre.run(grup, ids.get(id));
      }
      return true;
    });
    if (!desada) return res.status(409).json({ error: 'L’agenda ha canviat en una altra pestanya.' });
    res.json({ versio: versio + 1 });
  });

  /* ---------- enviament ---------- */

  // Un destinatari per petició, amb la mateixa política i quota que la clau API.
  router.post('/enviar', (req, res, next) => {
    const { compte } = res.locals;
    if (limited('portal-client:' + compte.client, 120)) return massa(res);
    if (!compte.active) return res.status(403).json({ codi: 'compte', error: 'Client no autoritzat.' });
    next();
  }, express.json({ limit: midaPeticio, strict: true }), async (req, res) => {
    const { compte } = res.locals, { enviament, ...missatge } = req.body || {};
    if (enviament !== undefined && !enviamentValid(enviament)) return res.status(400).json({ codi: 'camps', error: 'Enviament no vàlid.' });
    const r = await deliver({ usuari: compte.client, authorized_from: compte.authorized_from, api_key_hash: compte.api_key_hash }, missatge);
    // Un correu mal escrit no s'apunta a l'historial; els altres sí, encara que no hagin sortit.
    if (r.codi !== 'camps') apunta(db, compte.client, missatge, r.codi, now(), enviament);
    if (r.retry) res.set('Retry-After', String(r.retry));
    res.status(r.status).json({ codi: r.codi, error: r.error });
  });

  /* ---------- historial ---------- */

  // L'historial del compte, per pàgines.
  router.get('/historial', (req, res) => {
    const pagina = Number(req.query.pagina || 0);
    if (!Number.isInteger(pagina) || pagina < 0 || pagina > 10000) return res.status(400).json({ error: 'Pàgina no vàlida.' });
    res.json(llegeix(db, res.locals.compte.correu, pagina));
  });
  return router;
}
module.exports = { createAccounts };
