'use strict';
// Historial d'enviaments de cada compte. No desa ni el text ni els fitxers, només els noms dels fitxers.
const { randomUUID } = require('node:crypto');

const UN_ANY = 365 * 24 * 3600000;
const PER_PAGINA = 20;

// El que envia el portal per ajuntar els correus d'un mateix grup. 'lot' és un codi igual per a tots.
function enviamentValid(e) {
  const text = (v, max) => typeof v === 'string' && v.length <= max && !/[\r\n\x00]/.test(v);
  return Boolean(e) && /^[0-9a-f-]{36}$/.test(e.lot) && text(e.grup, 60) && text(e.titol, 200);
}

// Apunta un correu. Si es reintenta, només en canvia el resultat.
// Un error aquí no pot fer creure que el correu no ha sortit: per això s'atura en aquesta funció.
function apunta(db, client, missatge, codi, ara, enviament) {
  try {
    const compte = db.prepare('SELECT correu FROM comptes WHERE client=?').get(client);
    if (!compte) return; // client sense compte al portal
    const { lot, grup, titol } = enviament || { lot: randomUUID(), grup: '', titol: missatge.assumpte };
    const fitxers = (missatge.adjunts || []).map(a => a.nom);
    db.prepare('DELETE FROM enviaments WHERE compte=? AND quan < ?').run(compte.correu, ara - UN_ANY);
    db.prepare(`INSERT INTO enviaments(compte,lot,destinatari,assumpte,grup,adjunts,codi,quan) VALUES(?,?,?,?,?,?,?,?)
      ON CONFLICT(compte,lot,destinatari) DO UPDATE SET codi=excluded.codi`)
      .run(compte.correu, lot, missatge.destinatari, titol, grup, JSON.stringify(fitxers), codi, ara);
  } catch { console.error('No s’ha pogut apuntar un enviament a l’historial.'); }
}

// Els enviaments més nous primer, cadascun amb les seves persones.
function llegeix(db, compte, pagina) {
  const lots = db.prepare(`SELECT lot, min(quan) quan, assumpte, grup, adjunts FROM enviaments WHERE compte=?
    GROUP BY lot ORDER BY quan DESC, lot LIMIT ? OFFSET ?`).all(compte, PER_PAGINA + 1, pagina * PER_PAGINA);
  const correus = db.prepare('SELECT destinatari, codi FROM enviaments WHERE compte=? AND lot=? ORDER BY rowid');
  const enviaments = lots.slice(0, PER_PAGINA).map(l => ({
    quan: l.quan, assumpte: l.assumpte, grup: l.grup, adjunts: JSON.parse(l.adjunts), correus: correus.all(compte, l.lot)
  }));
  return { enviaments, mes: lots.length > PER_PAGINA };
}
module.exports = { enviamentValid, apunta, llegeix };
