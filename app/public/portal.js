// Pantalles, sessió, enviament i clau API.
import { $, api, avisa, compta, comprova, confirma, crea, error, errorCorreu, ocupat, posaNom, revisaEnEscriure, teNom } from './eines.js';
import { avanca } from './portada.js';
import * as agenda from './agenda.js';
import { adjunts, buidaAdjunts } from './adjunts.js';
import { buidaHistorial, obreHistorial } from './historial.js';

let compte = null; // { correu, nom, organitzacio, remitent, actiu, clau } quan hi ha sessió
let ultim = '';    // correu de l'última sessió: si n'entra un altre, no ha de veure l'esborrany
let enviant = false;

/* ---------- pantalles ---------- */

const PRIVADES = ['panell', 'gent', 'historial'];            // cal haver entrat
const SENSE_SESSIO = ['entra', 'registre', 'confirma', 'prova']; // només si no s'ha entrat
const VISTES = ['dev', ...PRIVADES, ...SENSE_SESSIO];
let codiConfirma = ''; // el codi de l'enllaç de confirmació: només en memòria

// Decideix quina pantalla toca segons l'adreça (#entra, #panell…) i si hi ha sessió.
function triaVista(h) {
  if (h === 'confirma' && !codiConfirma) return 'entra';
  if (PRIVADES.includes(h) && !compte) return 'entra';
  if (SENSE_SESSIO.includes(h) && compte) return 'panell';
  if (VISTES.includes(h)) return h;
  return 'inici';
}
// Ensenya la pantalla que toca i amaga les altres.
function encamina() {
  let h = location.hash.slice(1);
  if (h.startsWith('confirma-')) {
    codiConfirma = h.slice('confirma-'.length);
    h = 'confirma';
    history.replaceState(null, '', '#confirma'); // treu el codi de l'adreça
  }
  const vista = triaVista(h);
  // #prova és la mateixa pantalla d'escriure, però amb una clau API en lloc de la sessió.
  const escriu = vista === 'panell' || vista === 'prova';
  document.querySelectorAll('[data-vista]').forEach(v => {
    v.hidden = v.id !== 'v-' + vista && !(escriu && v.id === 'v-panell');
  });
  // Marca al menú la pantalla on s'és.
  document.querySelectorAll('#menu-compte a').forEach(a => {
    if (a.hash === '#' + vista) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  capcalera();
  menu(false);
  oblidaClaus();
  if (escriu) preparaEscriure();
  if (vista === 'gent') agenda.pinta();
  if (vista === 'historial') obreHistorial();
  if (vista === 'inici') avanca();

  // Dins de la portada, l'adreça pot ser una secció (#com, #usos…).
  const seccio = vista === 'inici' && h && document.getElementById(h);
  if (seccio) seccio.scrollIntoView();
  else scrollTo({ top: 0, behavior: 'instant' });
  if (['entra', 'registre', 'confirma'].includes(vista)) $(`#v-${vista} input`).focus({ preventScroll: true });
}
// Canvia el que es veu segons si hi ha sessió: data-dins és per a qui ha entrat i data-fora, per a qui no.
function capcalera() {
  const dins = Boolean(compte);
  $('#salutacio').replaceChildren();
  if (dins) $('#salutacio').append('Hola, ' + compte.nom.split(' ')[0], crea('small', { textContent: compte.organitzacio }));
  document.querySelectorAll('[data-dins]').forEach(el => { el.hidden = !dins; });
  document.querySelectorAll('[data-fora]').forEach(el => { el.hidden = dins; });
}
// Va a una pantalla. Si ja hi és, la torna a preparar.
function ves(h) {
  if (location.hash === '#' + h) encamina();
  else location.hash = h;
}
addEventListener('hashchange', encamina);

// Menú del mòbil.
const menuObert = () => $('#nav-sec').classList.contains('obert');
function menu(obert) {
  $('#nav-sec').classList.toggle('obert', obert);
  $('#obre-menu').setAttribute('aria-expanded', String(obert));
}
$('#obre-menu').addEventListener('click', () => menu(!menuObert()));
$('#nav-sec').addEventListener('click', () => menu(false));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuObert()) { menu(false); $('#obre-menu').focus(); }
});

/* ---------- formularis d'entrar, crear el compte i activar-lo ---------- */

const SENSE_CONNEXIO = ['error', 'No hem pogut connectar', 'Comprova la connexió i torna-ho a provar.'];
const AVARIA = ['error', 'El servei no està disponible', 'No és culpa teva. Torna-ho a provar d’aquí a uns minuts.'];
const MASSA = ['warning', 'Massa intents seguits', 'Espera un minut i torna-ho a provar.'];

// Guarda el compte que ha entrat i en carrega els contactes. Si abans n'hi havia un altre, n'esborra l'esborrany.
async function obreSessio(nou) {
  if (ultim && ultim !== nou.correu) buidaEscriure();
  compte = nou;
  ultim = nou.correu;
  try { await agenda.carrega(); }
  catch { $('#avis-gent').textContent = 'No s’han pogut carregar els contactes. Torna a carregar la pàgina.'; }
}
// Oblida el compte i esborra de la pàgina els contactes i l'historial.
function tancaSessio() { compte = null; agenda.buida(); buidaHistorial(); }

// Regles: cada funció rep el que s'ha escrit i retorna l'error, o '' si està bé.
function errorClau(v) {
  if (!v) return 'Escriu la contrasenya.';
  return '';
}
// Cal el nom i almenys un cognom.
function errorNom(v) {
  if (!v) return 'Escriu el teu nom i cognoms.';
  if (!/\S\s+\S/.test(v)) return 'Falta el cognom: escriu el nom i els cognoms.';
  if (v.length > 120) return 'El nom és massa llarg: hi caben 120 caràcters.';
  return '';
}
// L'organització és opcional: només se'n mira la llargada.
function errorOrganitzacio(v) {
  if (v.length > 120) return 'El nom de l’organització és massa llarg: hi caben 120 caràcters.';
  return '';
}
// Per a què es farà servir el compte.
function errorUs(v) {
  if (!v) return 'Explica breument què enviaràs.';
  if (v.length > 300) return 'El text és massa llarg: hi caben 300 caràcters.';
  return '';
}
// Contrasenya d'un compte nou: de 12 a 200 caràcters, com demana el servidor.
function errorClauNova(v) {
  if (!v) return 'Escriu una contrasenya.';
  if (v.length < 12) return `La contrasenya és massa curta: en té ${v.length} i n’ha de tenir 12 o més.`;
  if (v.length > 200) return 'La contrasenya és massa llarga: hi caben 200 caràcters.';
  return '';
}

// Els tres formularis funcionen igual: comprova els camps, bloqueja el botó, envia i explica la resposta.
// 'dades' retorna el que s'envia. 'respon' tracta els casos propis i retorna true si n'era un.
function formulariCompte({ nom, regles, ruta, espera, dades, respon }) {
  const form = $('#form-' + nom), msg = $(`#${nom}-msg`), boto = form.querySelector('button');
  revisaEnEscriure(regles);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!comprova(regles)) return;
    const cos = dades();
    msg.replaceChildren();
    ocupat(boto, espera);
    try {
      const r = await api('POST', ruta, cos);
      if (!await respon(r, msg, cos)) {
        if (r.estat === 429) avisa(msg, ...MASSA);
        else avisa(msg, ...AVARIA);
      }
    } catch { avisa(msg, ...SENSE_CONNEXIO); }
    ocupat(boto);
  });
}
// Llegeix una contrasenya i l'esborra de la pantalla.
function agafaClau(camp) {
  const contrasenya = camp.value;
  camp.value = '';
  return contrasenya;
}

// Entrar. Si el compte encara no està activat, recorda que cal obrir l'enllaç del correu.
formulariCompte({
  nom: 'entra', ruta: '/sessio', espera: 'Entrant…',
  regles: [[$('#e-correu'), errorCorreu], [$('#e-clau'), errorClau]],
  dades: () => ({ correu: $('#e-correu').value.trim(), contrasenya: agafaClau($('#e-clau')) }),
  async respon(r, msg) {
    if (r.ok) {
      await obreSessio(r.compte);
      $('#e-correu').value = '';
      ves('panell');
    } else if (r.codi === 'pendent') avisa(msg, 'warning', 'Falta confirmar el correu', 'Obre l’enllaç que t’hem enviat. Si no el trobes, mira a la brossa.');
    else if (r.estat === 401) {
      avisa(msg, 'error', 'El correu o la contrasenya no són correctes', 'Revisa’ls i torna-ho a provar.');
      $('#e-clau').focus();
    } else return false;
    return true;
  }
});

// Crear el compte. No diu si el correu ja en tenia un, per no revelar qui fa servir La Remesa.
formulariCompte({
  nom: 'registre', ruta: '/registre', espera: 'Creant el compte…',
  regles: [[$('#r-nom'), errorNom], [$('#r-org'), errorOrganitzacio], [$('#r-correu'), errorCorreu], [$('#r-us'), errorUs], [$('#r-clau'), errorClauNova]],
  dades: () => ({ nom: $('#r-nom').value, organitzacio: $('#r-org').value, correu: $('#r-correu').value.trim(), us: $('#r-us').value, contrasenya: $('#r-clau').value }),
  respon(r, msg, cos) {
    if (r.ok) {
      $('#form-registre').reset();
      avisa(msg, 'success', 'Mira el teu correu', `Hem enviat un enllaç a ${cos.correu} per activar el compte. Si no el trobes, mira a la brossa. Si ja tenies compte, inicia la sessió.`);
    } else if (r.estat === 400) avisa(msg, 'error', 'No s’ha pogut crear el compte', 'Hi ha alguna dada que no és vàlida. Revisa el formulari.');
    else return false;
    return true;
  }
});

// Activar el compte: s'hi arriba des de l'enllaç del correu i cal escriure la contrasenya.
formulariCompte({
  nom: 'confirma', ruta: '/confirma', espera: 'Activant…',
  regles: [[$('#c-clau'), errorClau]],
  dades: () => ({ token: codiConfirma, contrasenya: agafaClau($('#c-clau')) }),
  async respon(r, msg) {
    if (r.ok) {
      codiConfirma = '';
      await obreSessio(r.compte);
      ves('panell');
    } else if (r.codi === 'enllac') avisa(msg, 'error', 'Aquest enllaç ja no serveix', 'Si ja havies activat el compte, inicia la sessió. Si no, torna’l a crear i t’enviarem un enllaç nou.');
    else if (r.estat === 401) {
      avisa(msg, 'error', 'La contrasenya no és correcta', 'És la que vas triar en crear el compte.');
      $('#c-clau').focus();
    } else return false;
    return true;
  }
});

// Tancar la sessió. Si el servidor no respon, la sessió continua oberta i s'avisa.
$('#surt').addEventListener('click', async () => {
  let avis = '';
  if (enviant) avis = 'Encara s’estan enviant correus: els que falten no sortiran.';
  if (!await confirma('Segur que vols tancar la sessió?', avis, 'Tanca la sessió')) return;
  try {
    const r = await api('DELETE', '/sessio');
    if (!r.ok) throw new Error();
  } catch {
    await confirma('No s’ha pogut tancar la sessió', 'Comprova la connexió i torna-ho a provar.', 'D’acord');
    return;
  }
  tancaSessio();
  buidaEscriure();
  ves('inici');
});
// Ho avisa eines.js quan el servidor diu que la sessió ja no val.
addEventListener('sessio-caducada', () => {
  if (!compte) return;
  tancaSessio();
  ves('entra'); // l'esborrany es conserva per si torna a entrar la mateixa persona
  avisa($('#entra-msg'), 'warning', 'La sessió ha caducat', 'Torna a entrar per continuar.');
});

/* ---------- escriure ---------- */

const formulari = $('#send-form'), clauApi = $('#api-key'), to = $('#to'), assumpte = $('#subject'), text = $('#text');
const status = $('#status'), mata = $('#mata'); // el resultat, i el segell de la vista prèvia
let desti = 'una'; // 'una' (una sola adreça) o l'id d'un grup
// Ve del botó «Escriu al grup» de la pantalla de contactes.
addEventListener('escriu-grup', e => { desti = e.detail; ves('panell'); });

// Prepara la pantalla: amb sessió es pot escriure a un grup; sense, cal una clau API.
function preparaEscriure() {
  const dins = Boolean(compte);
  let titol = 'Prova la teva clau', remitent = 'L’adreça autoritzada de la clau';
  if (dins) { titol = 'Escriu un correu'; remitent = compte.remitent; }
  $('#t-panell').textContent = titol;
  $('#remitent').textContent = $('#p-de').textContent = remitent;
  $('#camp-clau').hidden = dins;
  $('#camp-qui').hidden = $('#text-ajuda').hidden = !dins;

  if (!dins || !agenda.grup(desti)) desti = 'una';
  const opcions = agenda.grups.map(g => crea('option', { value: g.id, textContent: `${g.nom} (${g.qui.size})` }));
  $('#a-qui').replaceChildren(...opcions, crea('option', { value: 'una', textContent: 'Una sola adreça' }));
  $('#a-qui').value = desti;
  previa();
}
// En triar un altre destí, treu el resultat anterior i refà la vista prèvia.
$('#a-qui').addEventListener('change', e => { desti = e.target.value; neteja(); previa(); });

// Llista de persones que rebran el correu.
function destins() {
  if (desti !== 'una') return agenda.membres(desti);
  const correu = to.value.trim();
  const conegut = agenda.gent.find(p => p.correu.toLowerCase() === correu.toLowerCase());
  return [conegut || { nom: '', correu }];
}
// Amb sessió hi posa el nom; amb la clau API el text surt tal com és.
function ambNom(t, persona) {
  if (!compte) return t;
  return posaNom(t, persona?.nom);
}

// Quants correus sortiran.
function infoGrup(qui) {
  if (desti === 'una') return '';
  if (!qui.length) return 'Aquest grup és buit. Afegeix-hi persones a «Contactes i grups».';
  return `Sortiran ${compta(qui.length, 'correu', 'correus separats')}. Ningú no veurà l’adreça dels altres.`;
}
// Avisa si el text porta {{nom}} i hi ha algú sense nom.
function avisSenseNom(qui) {
  const senseNom = qui.filter(p => p.correu && !p.nom).length;
  if (!compte || !senseNom || !teNom(assumpte.value + text.value)) return '';
  if (desti === 'una') return 'Aquesta adreça no té nom a «Contactes i grups»: el correu sortirà sense.';
  return `${compta(senseNom, 'persona no té', 'persones no tenen')} nom a «Contactes i grups»: el seu correu sortirà sense.`;
}
// El «Per a» de la vista prèvia: el nom del grup o, si només n'hi ha una, la persona.
function perA(qui) {
  if (!qui.length) return '';
  if (desti !== 'una') return `Grup «${agenda.grup(desti).nom}» (${compta(qui.length, 'persona', 'persones')})`;
  if (qui[0].nom) return `${qui[0].nom} (${qui[0].correu})`;
  return qui[0].correu;
}
// Escriu un valor a la vista prèvia, o un text gris si encara és buit.
function posaPrevia(el, valor, siEsBuit) {
  el.textContent = valor || siEsBuit;
  el.classList.toggle('buit', !valor);
}
// Lletres escrites i màxim. Canvia de color quan en falten poques (alt) i quan no n'hi caben més (ple).
function comptador(camp, max) {
  const n = camp.value.length, el = $(`#${camp.id}-n`);
  el.textContent = `${n.toLocaleString('ca-ES')} / ${max.toLocaleString('ca-ES')}`;
  el.dataset.nivell = '';
  if (n >= max * .9) el.dataset.nivell = 'alt';
  if (n >= max) el.dataset.nivell = 'ple';
}
// Actualitza la vista prèvia, els avisos i els comptadors de lletres.
function previa() {
  const qui = destins();
  let exemple = qui[0];
  if (desti !== 'una') exemple = { nom: '[nom]' }; // en un grup, el nom canvia a cada correu
  $('#camp-to').hidden = desti !== 'una';
  $('#a-qui-info').textContent = infoGrup(qui);
  $('#avis-nom').textContent = avisSenseNom(qui);
  posaPrevia($('#p-per'), perA(qui), 'Encara ningú');
  posaPrevia($('#p-assumpte'), ambNom(assumpte.value, exemple), 'Sense assumpte');
  posaPrevia($('#p-text'), ambNom(text.value, exemple), 'El text apareixerà aquí.');
  $('#p-adjunts').replaceChildren(...adjunts.map(a => crea('li', { textContent: a.nom })));
  comptador(assumpte, 200);
  comptador(text, 25000);
}
// Treu el resultat de l'últim enviament.
function neteja() {
  if (enviant) return;
  posaSegell('', 'ESBORRANY');
  status.replaceChildren();
  delete status.dataset.kind;
}
// El segell de la vista prèvia: ESBORRANY, ENVIANT, ENVIAT…
function posaSegell(kind, paraula) {
  mata.dataset.kind = kind;
  $('#mata-t').textContent = paraula;
}
// Deixa el formulari com el primer dia, també sense fitxers ni errors.
function buidaEscriure() {
  formulari.reset();
  desti = 'una';
  buidaAdjunts();
  REGLES.forEach(([el]) => error(el, ''));
  neteja();
}

// Amb la sessió iniciada no cal clau. Sense, ha de tenir la forma proj2_ i 43 caràcters.
function errorClauApi(v) {
  if (compte || /^proj2_[A-Za-z0-9_-]{43}$/.test(v)) return '';
  if (v) return 'Aquesta clau no és vàlida: ha de començar per proj2_ i estar sencera.';
  return 'Enganxa la teva clau API.';
}
// Només es comprova l'adreça si s'escriu a una sola persona.
function errorDesti(v) {
  if (desti !== 'una') return '';
  return errorCorreu(v);
}
// Un {{cognom}} o un {{nom sense tancar arribaria tal qual al destinatari.
function errorClaudators(v) {
  const dolent = /\{\{[^{}\n]{0,30}\}{0,2}/.exec(posaNom(v, 'x'));
  if (!compte || !dolent) return '';
  return `No entenem «${dolent[0].trim()}». Per posar el nom de cadascú, escriu {{nom}}.`;
}
function errorAssumpte(v) {
  if (!v) return 'Escriu un assumpte.';
  return errorClaudators(v);
}
// El màxim del servidor és en bytes, i una lletra amb accent n'ocupa dos.
function errorText(v) {
  if (!v) return 'Escriu el missatge.';
  if (new TextEncoder().encode(v).length > 100000) return 'El text és massa llarg.';
  return errorClaudators(v);
}
// Quina regla té cada camp. En escriure, es refà la vista prèvia i es treuen els errors ja corregits.
const REGLES = [[clauApi, errorClauApi], [to, errorDesti], [assumpte, errorAssumpte], [text, errorText]];
for (const [el] of REGLES) el.addEventListener('input', () => { neteja(); previa(); });
revisaEnEscriure(REGLES);
// Ho avisa adjunts.js quan s'afegeix o es treu un fitxer.
addEventListener('adjunts', () => { neteja(); previa(); });

// Insereix {{nom}} on hi ha el cursor, amb un espai al davant si cal.
$('#posa-nom').addEventListener('click', () => {
  const abans = text.value.slice(0, text.selectionStart);
  let marca = '{{nom}}';
  if (/\S$/.test(abans)) marca = ' ' + marca;
  text.setRangeText(marca, text.selectionStart, text.selectionEnd, 'end');
  text.focus();
  text.dispatchEvent(new Event('input'));
});

/* ---------- enviar ---------- */

// Què ha passat amb un correu: [color, segell, títol, explicació]
const CASOS = {
  acceptat: ['success', 'ENVIAT', 'Correu enviat', 'Ja va de camí.'],
  camps: ['error', 'RETORNAT', 'Hi ha alguna cosa mal escrita', 'Revisa l’adreça, l’assumpte, el text i els fitxers.'],
  clau: ['error', 'RETORNAT', 'La clau no és correcta', 'Comprova que l’has copiada sencera i que no s’ha anul·lat.'],
  sessio: ['error', 'RETORNAT', 'La sessió ha caducat', 'Torna a entrar per continuar.'],
  compte: ['error', 'RETORNAT', 'Aquest compte no pot enviar', 'Està suspès o no té cap adreça autoritzada. Parla amb l’operador.'],
  pes: ['error', 'RETORNAT', 'El correu pesa massa', 'Treu algun fitxer o escurça el text.'],
  minut: ['warning', 'ESPERA', 'Massa enviaments seguits', 'Espera un minut i torna-ho a provar. No ho repetirem sols.'],
  dia: ['warning', 'ESPERA', 'Has arribat al límit d’avui', 'Podràs tornar a enviar demà.'], // l'hora exacta es posa a explicacio()
  servei: ['error', 'RETORNAT', 'El servei no està disponible', 'Torna-ho a provar més tard.'],
  incert: ['warning', 'INCERT', 'No sabem si ha sortit', 'No el repeteixis encara: podria arribar dues vegades. Pregunta-ho a l’operador.']
};
// El límit diari torna a zero a mitjanit (UTC).
function explicacio(codi) {
  if (codi !== 'dia') return CASOS[codi][3];
  const DIA = 86400000, minuts = Math.ceil((DIA - Date.now() % DIA) / 60000);
  return `Podràs tornar a enviar d’aquí a ${Math.floor(minuts / 60)} h ${minuts % 60} min.`;
}

// Envia un correu i retorna el codi de CASOS. Davant del dubte, 'incert': és l'únic cas en què repetir podria duplicar el correu.
async function enviaAmbSessio(cos) {
  const r = await api('POST', '/enviar', cos);
  if (r.estat === 413) return 'pes';
  if (CASOS[r.codi]) return r.codi;
  return 'incert';
}
// El mateix, però per l'API pública i sense la sessió, com ho faria una web externa.
async function enviaAmbClau(cos, clau) {
  const r = await fetch('/api/enviar', { method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + clau }, body: JSON.stringify(cos) });
  // El límit per minut demana esperar 60 segons com a molt; el diari, més.
  if (r.status === 429 && Number(r.headers.get('Retry-After')) > 60) return 'dia';
  return { 200: 'acceptat', 400: 'camps', 401: 'clau', 403: 'compte', 413: 'pes', 429: 'minut' }[r.status] || 'incert';
}
// Tria el camí segons si hi ha clau. Si es talla la connexió, no se sap si el correu ha sortit.
async function enviaUn(cos, clau) {
  try {
    if (clau) return await enviaAmbClau(cos, clau);
    return await enviaAmbSessio(cos);
  } catch { return 'incert'; }
}

// Els que es poden tornar a enviar: ni els que ja han sortit ni els dubtosos.
const queFalten = cartes => cartes.filter(c => c.codi !== 'acceptat' && c.codi !== 'incert');

// Un correu per persona, un darrere l'altre. Si alguna cosa falla s'atura: mai no repeteix res tot sol.
async function envia(cartes, clau) {
  const boto = $('#enviar'), pendents = queFalten(cartes);
  enviant = true;
  ocupat(boto, 'Enviant…');
  posaSegell('pending', 'ENVIANT');
  let motiu = 'acceptat';
  for (const [i, carta] of pendents.entries()) {
    let titol = 'Enviant…';
    if (pendents.length > 1) titol = `Enviant ${i + 1} de ${pendents.length}…`;
    avisa(status, 'pending', titol, 'No tanquis la pàgina.');
    carta.codi = await enviaUn(carta.cos, clau);
    if (carta.codi !== 'acceptat') motiu = carta.codi;
    // Una dada mal escrita només afecta aquell correu; qualsevol altre error ho atura tot.
    if (!['acceptat', 'camps'].includes(carta.codi)) break;
  }
  enviant = false;
  ocupat(boto);
  if (!compte && !clau) { neteja(); return; } // la sessió s'ha tancat a mig enviar
  // Un dubte d'abans continua visible encara que la resta hagi anat bé.
  if (motiu === 'acceptat' && cartes.some(c => c.codi === 'incert')) motiu = 'incert';
  if (cartes.length > 1) resultatGrup(cartes, motiu);
  else resultatUn(motiu);
  status.focus();
}

// Resultat quan només hi havia un correu.
function resultatUn(motiu) {
  const [kind, segell, titol] = CASOS[motiu];
  let explica = explicacio(motiu);
  if (kind === 'error') explica += ' No ha sortit cap correu.';
  posaSegell(kind, segell);
  avisa(status, kind, titol, explica);
}
// Què ha passat amb cada persona i, si en falten, un botó per enviar només aquests.
function resultatGrup(cartes, motiu) {
  if (motiu === 'acceptat') {
    posaSegell('success', 'ENVIAT');
    avisa(status, 'success', 'Correus enviats', 'Ja van de camí.');
  } else {
    let titol = 'No ha sortit cap correu confirmat';
    if (cartes.some(c => c.codi === 'acceptat')) titol = 'No han sortit tots';
    posaSegell('warning', 'A MITGES');
    avisa(status, 'warning', titol, `${CASOS[motiu][2]}. ${explicacio(motiu)}`);
  }
  // La llista de persones, cadascuna amb el que ha passat amb el seu correu.
  const estats = { acceptat: 'Enviat', incert: 'No se sap' };
  status.append(crea('ul', {}, ...cartes.map(c => crea('li', {},
    crea('span', { textContent: c.qui }), crea('b', { textContent: estats[c.codi] || 'No ha sortit' })))));

  const falten = queFalten(cartes).length;
  if (!falten) return;
  const torna = crea('button', { type: 'button', className: 'pill fosc petit', textContent: 'Envia el que falta' });
  if (falten > 1) torna.textContent = `Envia els ${falten} que falten`;
  torna.addEventListener('click', () => envia(cartes));
  status.append(torna);
}

// Perquè l'historial ajunti tots els correus d'aquest enviament.
function dadesHistorial() {
  const lot = crypto.randomUUID();
  if (desti === 'una') return { lot, grup: '', titol: assumpte.value };
  return { lot, grup: agenda.grup(desti).nom, titol: ambNom(assumpte.value, { nom: '[nom]' }).slice(0, 200) };
}
// Prepara un correu per a cada persona i els envia.
formulari.addEventListener('submit', e => {
  e.preventDefault();
  if (enviant) return;
  const qui = destins();
  if (!qui.length) { $('#a-qui').focus(); return; }
  if (!comprova(REGLES)) return;
  let clau = '';
  if (!compte) clau = clauApi.value.trim();
  clauApi.value = '';
  const comu = { adjunts: adjunts.map(a => ({ nom: a.nom, contingut: a.contingut })) };
  if (compte) comu.enviament = dadesHistorial();
  const cartes = qui.map(p => ({
    qui: p.nom || p.correu,
    cos: { destinatari: p.correu, assumpte: ambNom(assumpte.value, p), text: ambNom(text.value, p), ...comu }
  }));
  envia(cartes, clau);
});
// Mentre s'envia, el navegador demana confirmació abans de tancar la pàgina.
addEventListener('beforeunload', e => { if (enviant) e.preventDefault(); });

/* ---------- clau API ---------- */

// La clau no es queda a la pantalla: s'esborra en canviar de vista o en sortir.
function oblidaClaus() {
  clauApi.value = '';
  $('#clau-text').textContent = '';
  $('#clau-nova').hidden = true;
  $('#clau-avis').textContent = '';
  pintaClau();
}
addEventListener('pagehide', oblidaClaus);

// Diu si hi ha una clau activa i adapta els botons. La clau mateixa no es pot tornar a veure.
function pintaClau() {
  const teClau = Boolean(compte?.clau);
  $('#clau-estat').textContent = 'Encara no tens cap clau activa.';
  $('#crea-clau').textContent = 'Crea una clau';
  $('#anulla-clau').hidden = !teClau;
  if (teClau) {
    $('#clau-estat').textContent = 'Tens una clau activa. Si la perds o creus que algú l’ha vista, crea’n una altra: l’antiga deixarà de funcionar.';
    $('#crea-clau').textContent = 'Crea una clau nova';
  }
}
// Crea (POST) o anul·la (DELETE) la clau.
async function gestionaClau(metode, boto) {
  oblidaClaus();
  boto.disabled = true;
  try {
    const r = await api(metode, '/clau');
    if (r.ok) {
      compte.clau = Boolean(r.clau);
      pintaClau();
      $('#clau-text').textContent = r.clau || '';
      $('#clau-nova').hidden = !r.clau;
      if (!r.clau) $('#clau-avis').textContent = 'Clau anul·lada. Ja no funciona.';
    } else if (r.estat !== 401) $('#clau-avis').textContent = r.error || 'No s’ha pogut fer el canvi. Torna-ho a provar.';
  } catch { $('#clau-avis').textContent = 'S’ha tallat la connexió. Si no veus cap clau, crea’n una altra.'; }
  boto.disabled = false;
}
// Crear-ne una de nova anul·la l'anterior: si ja n'hi havia, primer ho pregunta.
$('#crea-clau').addEventListener('click', async e => {
  const boto = e.currentTarget;
  if (compte.clau && !await confirma('Vols crear una clau nova?', 'La clau actual deixarà de funcionar a l’instant. Hauràs de posar la nova a la teva web.', 'Crea una clau nova')) return;
  gestionaClau('POST', boto);
});
// Anul·lar la clau, sempre amb confirmació.
$('#anulla-clau').addEventListener('click', async e => {
  const boto = e.currentTarget;
  if (await confirma('Vols anul·lar la clau?', 'La teva web deixarà d’enviar correus. Des d’aquí podràs continuar escrivint.', 'Anul·la la clau')) gestionaClau('DELETE', boto);
});

/* ---------- inici ---------- */

// La portada es veu de seguida. La resta espera a saber si hi ha sessió (vegeu arrencada.js), menys la guia (#dev).
const classes = document.documentElement.classList;
const calEsperar = classes.contains('carregant-vista') && location.hash !== '#dev';
if (!calEsperar) { classes.remove('carregant-vista'); encamina(); }
try {
  const r = await api('GET', '');
  if (r.compte) await obreSessio(r.compte);
} catch { /* sense connexió es mostra la web pública */ }
classes.remove('carregant', 'carregant-vista');
if (compte || calEsperar) encamina();
