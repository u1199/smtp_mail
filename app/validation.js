'use strict';
// Comprova les dades d'un correu abans d'enviar-lo: destinatari, assumpte, text i fitxers.
const { mailbox } = require('../base-haraka/plugins/client_policy');

// Fitxers adjunts: [{ nom, contingut }], amb el contingut en base64.
const MAX_ADJUNTS = 10, MAX_BYTES = 5 * 1024 * 1024;
// Només fotos i documents: els programes no passen, i Gmail tampoc els deixaria entrar.
const TIPUS = /\.(jpe?g|png|gif|webp|heic|pdf|txt|csv|docx?|xlsx?|pptx?|odt|ods|odp)$/i;
// Ni barres, ni caràcters de control, ni els invisibles que giren el text i amaguen l'extensió.
const NOM_DOLENT = /[\\/:*?"<>|\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
// Un fitxer: nom curt, d'un tipus permès i sense trampes, i contingut en base64 de debò.
function adjuntOk(a) {
  return a && typeof a.nom === 'string' && a.nom.length <= 100 && TIPUS.test(a.nom) && !NOM_DOLENT.test(a.nom) &&
    typeof a.contingut === 'string' && a.contingut.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(a.contingut);
}
// Tots els fitxers junts: com a màxim 10 i 5 MB.
function adjuntsOk(llista) {
  if (llista === undefined) return true;
  if (!Array.isArray(llista) || llista.length > MAX_ADJUNTS || !llista.every(adjuntOk)) return false;
  return llista.reduce((total, a) => total + Buffer.byteLength(a.contingut, 'base64'), 0) <= MAX_BYTES;
}

// Cap camp desconegut. L'assumpte no pot tenir salts de línia: hi colarien altres capçaleres.
function validMessage(body) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(k => ['destinatari', 'assumpte', 'text', 'remitent', 'adjunts'].includes(k)) &&
    mailbox(body.destinatari) && (body.remitent === undefined || mailbox(body.remitent)) &&
    typeof body.assumpte === 'string' && body.assumpte.trim().length > 0 && body.assumpte.length <= 200 && !/[\r\n\x00]/.test(body.assumpte) &&
    typeof body.text === 'string' && body.text.trim().length > 0 && Buffer.byteLength(body.text) <= 100000 && !body.text.includes('\0') &&
    adjuntsOk(body.adjunts);
}
module.exports = { mailbox, validMessage };
