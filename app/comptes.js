'use strict';
// Comptes del portal: registre, sessió, clau API, agenda i enviament. Cada compte aprovat s'enllaça amb una fila de clients.
const express = require('express');
const { randomBytes } = require('node:crypto');
const { keyHash, newKey, passwordHash, passwordMatches } = require('./db');
const { atomic, GRANT_USER } = require('../base-haraka/plugins/client_policy');
const { mailbox } = require('./validation');
const COOKIE = '__Host-sessio', HORES = 8 * 3600000, MAX_PENDENTS = 500, MAX_CONTACTES = 500, MAX_GRUPS = 100;
const DIA = 24 * 3600000, LIMIT_NOU = 50; // correus al dia d'un compte nou
// Client propi del portal per als correus de confirmació. El seu límit diari també limita les altes; si se suspèn, no n'hi ha cap més.
const CLIENT_ALTES = 'laremesa-altes', ALTES_DIA = 30, MAX_REENVIAMENTS = 3;
const HASH_FALS = passwordHash(randomBytes(16).toString('hex'));
const text = (v, max, min = 1) => typeof v === 'string' && v.trim().length >= min && v.length <= max && !/[\r\n\x00]/.test(v);

function createAccounts({ db, limited, deliver, now, portal, remitent }) {
  const router = express.Router();
  const massa = res => res.set('Retry-After', '60').status(429).json({ codi: 'minut', error: 'Massa peticions. Torna-ho a provar més tard.' });
  const perfil = c => ({ correu: c.correu, nom: c.nom, organitzacio: c.organitzacio, remitent: c.authorized_from, actiu: !!c.active, clau: !!c.clau_visible && !!c.api_key_hash });

  router.use((req, res, next) => {
    if (limited('portal:' + req.ip, 240)) return massa(res);
    // Exigir JSON (a més de SameSite=Strict) impedeix que un formulari d'una altra web actuï amb la sessió.
    if (req.method !== 'GET' && !req.is('application/json')) return res.status(415).json({ error: 'Cal enviar JSON.' });
    next();
  }, express.json({ limit: '128kb', strict: true }));

  // Envia l'enllaç de confirmació: com a màxim 3 al dia per adreça i un per minut, perquè ningú no pugui omplir la bústia d'un altre.
  function potEnviar(correu) {
    const v = db.prepare('SELECT * FROM verificacions WHERE compte=?').get(correu);
    return !v || v.expira < now() || (v.enviats < MAX_REENVIAMENTS && v.darrer + 60000 <= now());
  }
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
    const ocupat = nom => nom === GRANT_USER || nom === CLIENT_ALTES || db.prepare('SELECT 1 FROM clients WHERE usuari=? UNION SELECT 1 FROM smtp_internal WHERE usuari=?').get(nom, nom);
    let nom = base;
    for (let n = 2; ocupat(nom); n++) nom = `${base}-${n}`;
    return nom;
  }

  router.post('/registre', async (req, res) => {
    if (limited('registre:' + req.ip, 5)) return massa(res);
    const { correu, nom, organitzacio = '', us, contrasenya } = req.body;
    if (!mailbox(correu) || !text(nom, 120) || !/\S\s+\S/.test(nom) || !text(organitzacio, 120, 0) || !text(us, 300) || !text(contrasenya, 200, 12)) return res.status(400).json({ error: 'Revisa les dades del formulari.' });
    db.prepare('DELETE FROM comptes WHERE client IS NULL AND creat < ?').run(now() - 7 * DIA);
    if (db.prepare('SELECT count(*) n FROM comptes WHERE client IS NULL').get().n >= MAX_PENDENTS) return res.status(503).json({ error: 'Ara no podem rebre més sol·licituds.' });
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

  function obreSessio(res, id) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expira < ?').run(now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(keyHash(token), id, now() + HORES);
    res.cookie(COOKIE, token, { path: '/', httpOnly: true, secure: true, sameSite: 'strict', maxAge: HORES });
    res.json({ compte: perfil(sessio(token)) });
  }

  // Demana l'enllaç i també la contrasenya: així no es pot activar un compte que ha creat algú altre amb la teva adreça.
  router.post('/confirma', (req, res) => {
    const { token, contrasenya } = req.body;
    if (limited('confirma:' + req.ip, 10)) return massa(res);
    if (typeof token !== 'string' || typeof contrasenya !== 'string' || contrasenya.length > 200) return res.status(400).json({ codi: 'enllac', error: 'L’enllaç no és vàlid.' });
    const compte = db.prepare(`SELECT c.* FROM verificacions v JOIN comptes c ON c.correu=v.compte
      WHERE v.token_hash=? AND v.expira >= ? AND c.client IS NULL`).get(keyHash(token), now());
    if (!compte) return res.status(400).json({ codi: 'enllac', error: 'L’enllaç ha caducat o ja s’ha fet servir.' });
    if (!passwordMatches(contrasenya, compte.hash)) return res.status(401).json({ error: 'La contrasenya no és correcta.' });
    atomic(db, () => {
      const client = nomClient(compte.correu);
      db.prepare('INSERT INTO clients(usuari,authorized_from,api_key_hash,daily_limit) VALUES(?,?,?,?)').run(client, remitent, keyHash(newKey()), LIMIT_NOU);
      db.prepare('UPDATE comptes SET client=?, clau_visible=0 WHERE correu=?').run(client, compte.correu);
      db.prepare('DELETE FROM verificacions WHERE compte=?').run(compte.correu);
    });
    obreSessio(res, compte.correu);
  });

  router.post('/sessio', async (req, res) => {
    const { correu, contrasenya } = req.body;
    if (!mailbox(correu) || typeof contrasenya !== 'string' || contrasenya.length > 200) return res.status(401).json({ error: 'El correu o la contrasenya no són correctes.' });
    const id = correu.toLowerCase();
    if (limited('entra:' + req.ip, 10) || limited('entra:' + id, 10)) return massa(res);
    const compte = db.prepare('SELECT * FROM comptes WHERE correu=?').get(id);
    if (!passwordMatches(contrasenya, compte ? compte.hash : HASH_FALS) || !compte) return res.status(401).json({ error: 'El correu o la contrasenya no són correctes.' });
    if (!compte.client) {
      if (potEnviar(id)) await enviaEnllac(id); // l'enllaç anterior pot haver caducat o no haver arribat
      return res.status(403).json({ codi: 'pendent', error: 'Falta confirmar el correu.' });
    }
    obreSessio(res, id);
  });

  const sessio = token => db.prepare(`SELECT c.*, k.active, k.authorized_from, k.api_key_hash FROM sessions s
    JOIN comptes c ON c.correu=s.compte JOIN clients k ON k.usuari=c.client WHERE s.token_hash=? AND s.expira >= ?`).get(keyHash(token), now());
  const llegeix = req => (new RegExp(`(?:^|; )${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(req.get('cookie') || '') || [])[1];

  router.get('/', (req, res) => { const token = llegeix(req), compte = token && sessio(token); res.json({ compte: compte ? perfil(compte) : null }); });
  router.delete('/sessio', (req, res) => {
    const token = llegeix(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(keyHash(token));
    res.clearCookie(COOKIE, { path: '/', httpOnly: true, secure: true, sameSite: 'strict' }).json({ compte: null });
  });

  // A partir d'aquí cal haver iniciat la sessió.
  router.use((req, res, next) => {
    const token = llegeix(req); res.locals.compte = token && sessio(token);
    if (!res.locals.compte) return res.status(401).json({ codi: 'sessio', error: 'La sessió ha caducat.' });
    next();
  });

  // Canvia la clau del client. Sense clau visible en queda una d'aleatòria que ningú no coneix: el portal necessita que n'hi hagi una.
  function canviaClau(visible) {
    return (req, res) => {
      const { compte } = res.locals;
      if (!compte.active || !compte.api_key_hash) return res.status(403).json({ codi: 'compte', error: 'Aquest compte no pot gestionar claus. Parla amb l’operador.' });
      const clau = newKey();
      atomic(db, () => {
        db.prepare('UPDATE clients SET api_key_hash=? WHERE usuari=?').run(keyHash(clau), compte.client);
        db.prepare('UPDATE comptes SET clau_visible=? WHERE correu=?').run(visible, compte.correu);
      });
      res.json(visible ? { clau } : { estat: 'anullada' });
    };
  }
  router.post('/clau', canviaClau(1));
  router.delete('/clau', canviaClau(0));

  router.get('/agenda', (req, res) => {
    const { correu, versio } = res.locals.compte;
    const membres = db.prepare('SELECT contacte FROM grup_contactes WHERE grup=?');
    res.json({ versio, contactes: db.prepare('SELECT id,nom,correu FROM contactes WHERE compte=? ORDER BY id').all(correu),
      grups: db.prepare('SELECT id,nom FROM grups WHERE compte=? ORDER BY id').all(correu).map(g => ({ nom: g.nom, qui: membres.all(g.id).map(m => m.contacte) })) });
  });

  function agendaValida({ versio, contactes, grups }) {
    if (!Number.isInteger(versio) || !Array.isArray(contactes) || !Array.isArray(grups) || contactes.length > MAX_CONTACTES || grups.length > MAX_GRUPS) return false;
    const unics = llista => new Set(llista).size === llista.length;
    if (!contactes.every(c => c && ['string', 'number'].includes(typeof c.id) && (c.nom === '' || text(c.nom, 80)) && mailbox(c.correu))) return false;
    if (!grups.every(g => g && text(g.nom, 60) && Array.isArray(g.qui) && unics(g.qui))) return false;
    const ids = new Set(contactes.map(c => c.id));
    return ids.size === contactes.length && unics(contactes.map(c => c.correu.toLowerCase())) && unics(grups.map(g => g.nom.trim().toLowerCase())) && grups.every(g => g.qui.every(id => ids.has(id)));
  }
  // Desa l'agenda sencera. La versió evita que dues pestanyes es trepitgin els canvis.
  router.put('/agenda', (req, res) => {
    if (!agendaValida(req.body)) return res.status(400).json({ error: 'Revisa els contactes i els grups.' });
    const { correu } = res.locals.compte, { versio, contactes, grups } = req.body;
    const desada = atomic(db, () => {
      if (!db.prepare('UPDATE comptes SET versio=versio+1 WHERE correu=? AND versio=?').run(correu, versio).changes) return false;
      db.prepare('DELETE FROM grups WHERE compte=?').run(correu);
      db.prepare('DELETE FROM contactes WHERE compte=?').run(correu);
      const ids = new Map(contactes.map(c => [c.id, db.prepare('INSERT INTO contactes(compte,nom,correu) VALUES(?,?,?)').run(correu, c.nom.trim(), c.correu).lastInsertRowid]));
      for (const g of grups) {
        const grup = db.prepare('INSERT INTO grups(compte,nom) VALUES(?,?)').run(correu, g.nom.trim()).lastInsertRowid;
        for (const id of g.qui) db.prepare('INSERT INTO grup_contactes VALUES(?,?)').run(grup, ids.get(id));
      }
      return true;
    });
    if (!desada) return res.status(409).json({ error: 'L’agenda ha canviat en una altra pestanya.' });
    res.json({ versio: versio + 1 });
  });

  // Un destinatari per petició, amb la mateixa política i quota que la clau API.
  router.post('/enviar', async (req, res) => {
    const { compte } = res.locals;
    if (limited('portal-client:' + compte.client, 120)) return massa(res);
    if (!compte.active) return res.status(403).json({ codi: 'compte', error: 'Client no autoritzat.' });
    const r = await deliver({ usuari: compte.client, authorized_from: compte.authorized_from, api_key_hash: compte.api_key_hash }, req.body);
    if (r.retry) res.set('Retry-After', String(r.retry));
    res.status(r.status).json({ codi: r.codi, error: r.error });
  });
  return router;
}
module.exports = { createAccounts };
