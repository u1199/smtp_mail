// Pantalles, sessió, enviament i clau API.
import { $, api, avisa, compta, comprova, confirma, crea, error, errorCorreu, ocupat, posaNom, revisaEnEscriure, teNom } from './eines.js';
import { avanca } from './portada.js';
import * as agenda from './agenda.js';

let compte = null; // { correu, nom, remitent, actiu, clau } quan hi ha sessió
let ultim = '';    // correu de l'última sessió: si n'entra un altre, no ha de veure l'esborrany
let enviant = false;

/* ---------- pantalles ---------- */
const PRIVADES = ['panell', 'gent'], VISTES = ['entra', 'registre', 'confirma', 'dev', 'prova', ...PRIVADES];
let enllac = '';   // codi de l'enllaç de confirmació: només en memòria
function encamina() {
  let h = location.hash.slice(1);
  if (h.startsWith('confirma-')) { enllac = h.slice(9); h = 'confirma'; history.replaceState(null, '', '#confirma'); }
  if (h === 'confirma' && !enllac) h = 'entra';
  if (PRIVADES.includes(h) && !compte) h = 'entra';
  if (['entra', 'registre', 'confirma', 'prova'].includes(h) && compte) h = 'panell';
  const vista = VISTES.includes(h) ? h : 'inici';
  // #prova és la mateixa pantalla d'escriure, però amb una clau API en lloc de la sessió.
  document.querySelectorAll('[data-vista]').forEach(v => { v.hidden = v.id !== 'v-' + (vista === 'prova' ? 'panell' : vista); });
  document.querySelectorAll('#menu-compte a').forEach(a => a.hash === '#' + vista ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  capcalera(); menu(false); oblidaClaus();
  if (vista === 'panell' || vista === 'prova') preparaEscriure();
  if (vista === 'gent') agenda.pinta();
  if (vista === 'inici') avanca();
  const seccio = vista === 'inici' && h && document.getElementById(h);
  if (seccio) seccio.scrollIntoView(); else scrollTo({ top: 0, behavior: 'instant' });
  if (['entra', 'registre', 'confirma'].includes(vista)) $(`#v-${vista} input`).focus({ preventScroll: true });
}
function capcalera() {
  const dins = !!compte;
  $('#salutacio').replaceChildren(...(dins ? ['Hola, ' + compte.nom.split(' ')[0], crea('small', { textContent: compte.organitzacio })] : []));
  $('#nav-fora').hidden = $('#nav-sec').hidden = $('#obre-menu').hidden = $('#cal-compte').hidden = dins;
  $('#nav-dins').hidden = $('#menu-compte').hidden = $('#bloc-clau').hidden = !dins;
}
const ves = h => { if (location.hash === '#' + h) encamina(); else location.hash = h; };
addEventListener('hashchange', encamina);

const menu = obert => { $('#nav-sec').classList.toggle('obert', obert); $('#obre-menu').setAttribute('aria-expanded', String(obert)); };
$('#obre-menu').addEventListener('click', () => menu(!$('#nav-sec').classList.contains('obert')));
$('#nav-sec').addEventListener('click', () => menu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#nav-sec').classList.contains('obert')) { menu(false); $('#obre-menu').focus(); } });

/* ---------- sessió ---------- */
const SENSE_CONNEXIO = ['error', 'No hem pogut connectar', 'Comprova la connexió i torna-ho a provar.'];
const AVARIA = ['error', 'El servei no està disponible', 'No és culpa teva. Torna-ho a provar d’aquí a uns minuts.'];
const MASSA = ['warning', 'Massa intents seguits', 'Espera un minut i torna-ho a provar.'];

async function obreSessio(nou) {
  if (ultim && ultim !== nou.correu) buidaEscriure();
  compte = nou; ultim = nou.correu;
  try { await agenda.carrega(); } catch { $('#avis-gent').textContent = 'No s’han pogut carregar els contactes. Torna a carregar la pàgina.'; }
}
function tancaSessio() { compte = null; agenda.buida(); }

const REGLES_ENTRA = [[$('#e-correu'), errorCorreu], [$('#e-clau'), v => v ? '' : 'Escriu la contrasenya.']];
const REGLES_REGISTRE = [
  [$('#r-nom'), v => !v ? 'Escriu el teu nom i cognoms.' : !/\S\s+\S/.test(v) ? 'Falta el cognom: escriu el nom i els cognoms.' : v.length > 120 ? 'El nom és massa llarg: hi caben 120 caràcters.' : ''],
  [$('#r-org'), v => v.length > 120 ? 'El nom de l’organització és massa llarg: hi caben 120 caràcters.' : ''],
  [$('#r-correu'), errorCorreu],
  [$('#r-us'), v => !v ? 'Explica breument què enviaràs.' : v.length > 300 ? 'El text és massa llarg: hi caben 300 caràcters.' : ''],
  [$('#r-clau'), v => !v ? 'Escriu una contrasenya.' : v.length < 12 ? `La contrasenya és massa curta: en té ${v.length} i n’ha de tenir 12 o més.` : v.length > 200 ? 'La contrasenya és massa llarga: hi caben 200 caràcters.' : '']
];
revisaEnEscriure(REGLES_ENTRA); revisaEnEscriure(REGLES_REGISTRE);

$('#form-entra').addEventListener('submit', async e => {
  e.preventDefault();
  const correu = $('#e-correu'), clau = $('#e-clau'), b = e.target.querySelector('button'), msg = $('#entra-msg');
  if (!comprova(REGLES_ENTRA)) return;
  const contrasenya = clau.value;
  clau.value = ''; msg.replaceChildren(); ocupat(b, 'Entrant…');
  try {
    const r = await api('POST', '/sessio', { correu: correu.value.trim(), contrasenya });
    if (r.ok) { await obreSessio(r.compte); correu.value = ''; ves('panell'); }
    else if (r.codi === 'pendent') avisa(msg, 'warning', 'Falta confirmar el correu', 'Obre l’enllaç que t’hem enviat. Si no el trobes, mira a la brossa.');
    else if (r.estat === 429) avisa(msg, ...MASSA);
    else if (r.estat === 401) { avisa(msg, 'error', 'El correu o la contrasenya no són correctes', 'Revisa’ls i torna-ho a provar.'); clau.focus(); }
    else avisa(msg, ...AVARIA);
  } catch { avisa(msg, ...SENSE_CONNEXIO); }
  ocupat(b);
});

$('#form-registre').addEventListener('submit', async e => {
  e.preventDefault();
  const nom = $('#r-nom'), correu = $('#r-correu'), us = $('#r-us'), clau = $('#r-clau'), b = e.target.querySelector('button'), msg = $('#registre-msg');
  if (!comprova(REGLES_REGISTRE)) return;
  msg.replaceChildren(); ocupat(b, 'Creant el compte…');
  try {
    const r = await api('POST', '/registre', { nom: nom.value, organitzacio: $('#r-org').value, correu: correu.value.trim(), us: us.value, contrasenya: clau.value });
    if (r.ok) { const on = correu.value.trim(); e.target.reset(); avisa(msg, 'success', 'Mira el teu correu', `Hem enviat un enllaç a ${on} per activar el compte. Si no el trobes, mira a la brossa. Si ja tenies compte, inicia la sessió.`); }
    else if (r.estat === 429) avisa(msg, ...MASSA);
    else if (r.estat === 400) avisa(msg, 'error', 'No s’ha pogut crear el compte', 'Hi ha alguna dada que no és vàlida. Revisa el formulari.');
    else avisa(msg, ...AVARIA);
  } catch { avisa(msg, ...SENSE_CONNEXIO); }
  ocupat(b);
});

const REGLES_CONFIRMA = [[$('#c-clau'), v => v ? '' : 'Escriu la contrasenya.']];
revisaEnEscriure(REGLES_CONFIRMA);
$('#form-confirma').addEventListener('submit', async e => {
  e.preventDefault();
  const clau = $('#c-clau'), b = e.target.querySelector('button'), msg = $('#confirma-msg');
  if (!comprova(REGLES_CONFIRMA)) return;
  const contrasenya = clau.value;
  clau.value = ''; msg.replaceChildren(); ocupat(b, 'Activant…');
  try {
    const r = await api('POST', '/confirma', { token: enllac, contrasenya });
    if (r.ok) { enllac = ''; await obreSessio(r.compte); ves('panell'); }
    else if (r.codi === 'enllac') avisa(msg, 'error', 'Aquest enllaç ja no serveix', 'Si ja havies activat el compte, inicia la sessió. Si no, torna’l a crear i t’enviarem un enllaç nou.');
    else if (r.estat === 401) { avisa(msg, 'error', 'La contrasenya no és correcta', 'És la que vas triar en crear el compte.'); clau.focus(); }
    else if (r.estat === 429) avisa(msg, ...MASSA);
    else avisa(msg, ...AVARIA);
  } catch { avisa(msg, ...SENSE_CONNEXIO); }
  ocupat(b);
});

$('#surt').addEventListener('click', async () => {
  if (!await confirma('Segur que vols tancar la sessió?', enviant ? 'Encara s’estan enviant correus: els que falten no sortiran.' : '', 'Tanca la sessió')) return;
  try { if (!(await api('DELETE', '/sessio')).ok) throw new Error(); }
  catch { await confirma('No s’ha pogut tancar la sessió', 'Comprova la connexió i torna-ho a provar.', 'D’acord'); return; }
  tancaSessio(); buidaEscriure(); ves('inici');
});
addEventListener('sessio-caducada', () => {
  if (!compte) return;
  tancaSessio(); ves('entra'); // l'esborrany es conserva per si torna a entrar la mateixa persona
  avisa($('#entra-msg'), 'warning', 'La sessió ha caducat', 'Torna a entrar per continuar.');
});

/* ---------- escriure ---------- */
const formulari = $('#send-form'), clauApi = $('#api-key'), to = $('#to'), assumpte = $('#subject'), text = $('#text');
const status = $('#status'), mata = $('#mata');
let desti = 'una';
addEventListener('escriu-grup', e => { desti = e.detail; ves('panell'); });

function preparaEscriure() {
  const dins = !!compte;
  $('#t-panell').textContent = dins ? 'Escriu un correu' : 'Prova la teva clau';
  $('#camp-clau').hidden = $('#torna-dev').hidden = dins; $('#camp-qui').hidden = $('#text-ajuda').hidden = !dins;
  $('#remitent').textContent = $('#p-de').textContent = dins ? compte.remitent : 'L’adreça autoritzada de la clau';
  if (!dins || !agenda.grup(desti)) desti = 'una';
  $('#a-qui').replaceChildren(...agenda.grups.map(g => crea('option', { value: g.id, textContent: `${g.nom} (${g.qui.size})` })), crea('option', { value: 'una', textContent: 'Una sola adreça' }));
  $('#a-qui').value = desti;
  previa();
}
$('#a-qui').addEventListener('change', e => { desti = e.target.value; neteja(); previa(); });

const destins = () => {
  if (desti !== 'una') return agenda.membres(desti);
  const correu = to.value.trim();
  return [agenda.gent.find(p => p.correu.toLowerCase() === correu.toLowerCase()) || { nom: '', correu }];
};
const ambNom = (t, p) => compte ? posaNom(t, p?.nom) : t;
const xifra = n => n.toLocaleString('ca-ES');

function previa() {
  const una = desti === 'una', qui = destins(), p = qui[0];
  $('#camp-to').hidden = !una;
  $('#a-qui-info').textContent = una ? '' : qui.length ? `Sortiran ${compta(qui.length, 'correu', 'correus separats')}. Ningú no veurà l’adreça dels altres.` : 'Aquest grup és buit. Afegeix-hi persones a «Contactes i grups».';
  const senseNom = qui.filter(x => x.correu && !x.nom).length;
  $('#avis-nom').textContent = !compte || !senseNom || !teNom(assumpte.value + text.value) ? '' :
    una ? 'Aquesta adreça no té nom a «Contactes i grups»: el correu sortirà sense.' : `${compta(senseNom, 'persona no té', 'persones no tenen')} nom a «Contactes i grups»: el seu correu sortirà sense.`;
  const posa = (el, v, buit) => { el.textContent = v || buit; el.classList.toggle('buit', !v); };
  posa($('#p-per'), p && (p.nom ? `${p.nom} (${p.correu})` : p.correu), 'Encara ningú');
  posa($('#p-assumpte'), ambNom(assumpte.value, p), 'Sense assumpte');
  posa($('#p-text'), ambNom(text.value, p), 'El text apareixerà aquí.');
  for (const [el, max] of [[assumpte, 200], [text, 25000]]) {
    const s = $('#' + el.id + '-n'), n = el.value.length;
    s.textContent = `${xifra(n)} / ${xifra(max)}`;
    s.dataset.nivell = n >= max ? 'ple' : n >= max * .9 ? 'alt' : '';
  }
}
function neteja() {
  if (enviant) return;
  delete mata.dataset.kind; $('#mata-t').textContent = 'ESBORRANY';
  status.replaceChildren(); delete status.dataset.kind;
}
function buidaEscriure() { formulari.reset(); desti = 'una'; REGLES.forEach(([el]) => error(el, '')); neteja(); }

// Un {{cognom}} o un {{nom sense tancar arribaria tal qual al destinatari.
const claudator = v => { const mal = compte && /\{\{[^{}\n]{0,30}\}{0,2}/.exec(posaNom(v, 'x')); return mal ? `No entenem «${mal[0].trim()}». Per posar el nom de cadascú, escriu {{nom}}.` : ''; };
const REGLES = [
  [clauApi, v => compte || /^proj2_[A-Za-z0-9_-]{43}$/.test(v) ? '' : v ? 'Aquesta clau no és vàlida: ha de començar per proj2_ i estar sencera.' : 'Enganxa la teva clau API.'],
  [to, v => desti !== 'una' ? '' : errorCorreu(v)],
  [assumpte, v => !v ? 'Escriu un assumpte.' : claudator(v)],
  [text, v => !v ? 'Escriu el missatge.' : claudator(v) ? claudator(v) : new TextEncoder().encode(v).length > 100000 ? 'El text és massa llarg.' : '']
];
for (const [el, regla] of REGLES) el.addEventListener('input', () => {
  neteja(); previa();
  if (el.getAttribute('aria-invalid') === 'true') error(el, regla(el.value.trim()));
});
$('#posa-nom').addEventListener('click', () => {
  const abans = text.value.slice(0, text.selectionStart);
  text.setRangeText((/\S$/.test(abans) ? ' ' : '') + '{{nom}}', text.selectionStart, text.selectionEnd, 'end');
  text.focus(); text.dispatchEvent(new Event('input'));
});

/* Què ha passat amb un correu: [color, segell, títol, explicació] */
const demaAlDia = () => { const m = Math.ceil((86400000 - Date.now() % 86400000) / 60000); return `${Math.floor(m / 60)} h ${m % 60} min`; };
const CASOS = {
  acceptat: ['success', 'ENVIAT', 'Correu enviat', () => 'Ja va de camí.'],
  camps: ['error', 'RETORNAT', 'Hi ha alguna cosa mal escrita', () => 'Revisa l’adreça, l’assumpte i el text.'],
  clau: ['error', 'RETORNAT', 'La clau no és correcta', () => 'Comprova que l’has copiada sencera i que no s’ha anul·lat.'],
  sessio: ['error', 'RETORNAT', 'La sessió ha caducat', () => 'Torna a entrar per continuar.'],
  compte: ['error', 'RETORNAT', 'Aquest compte no pot enviar', () => 'Està suspès o no té cap adreça autoritzada. Parla amb l’operador.'],
  pes: ['error', 'RETORNAT', 'El correu pesa massa', () => 'Escurça el text.'],
  minut: ['warning', 'ESPERA', 'Massa enviaments seguits', () => 'Espera un minut i torna-ho a provar. No ho repetirem sols.'],
  dia: ['warning', 'ESPERA', 'Has arribat al límit d’avui', () => `Podràs tornar a enviar d’aquí a ${demaAlDia()}.`],
  servei: ['error', 'RETORNAT', 'El servei no està disponible', () => 'Torna-ho a provar més tard.'],
  incert: ['warning', 'INCERT', 'No sabem si ha sortit', () => 'No el repeteixis encara: podria arribar dues vegades. Pregunta-ho a l’operador.']
};
// Davant del dubte, 'incert': és l'únic cas en què repetir podria duplicar el correu.
async function enviaUn(cos, clau) {
  try {
    if (!clau) { const r = await api('POST', '/enviar', cos); return CASOS[r.codi] ? r.codi : r.estat === 413 ? 'pes' : 'incert'; }
    const r = await fetch('/api/enviar', { method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + clau }, body: JSON.stringify(cos) });
    if (r.status === 429) return Number(r.headers.get('Retry-After')) > 60 ? 'dia' : 'minut';
    return { 200: 'acceptat', 400: 'camps', 401: 'clau', 403: 'compte', 413: 'pes' }[r.status] || 'incert';
  } catch { return 'incert'; }
}

// Un correu per persona, un darrere l'altre. Si alguna cosa falla s'atura: mai no repeteix res tot sol.
async function envia(cartes, clau) {
  const b = $('#enviar');
  enviant = true; ocupat(b, 'Enviant…');
  mata.dataset.kind = 'pending'; $('#mata-t').textContent = 'ENVIANT';
  let motiu = 'acceptat';
  const pendents = cartes.filter(c => !['acceptat', 'incert'].includes(c.codi));
  for (const [i, carta] of pendents.entries()) {
    avisa(status, 'pending', pendents.length > 1 ? `Enviant ${i + 1} de ${pendents.length}…` : 'Enviant…', 'No tanquis la pàgina.');
    carta.codi = await enviaUn(carta.cos, clau);
    if (carta.codi !== 'acceptat') motiu = carta.codi;
    if (!['acceptat', 'camps'].includes(carta.codi)) break;
  }
  enviant = false; ocupat(b);
  if (!compte && !clau) { neteja(); return; } // la sessió s'ha tancat a mig enviar
  // Un dubte d'abans continua visible encara que la resta hagi anat bé.
  if (motiu === 'acceptat' && cartes.some(c => c.codi === 'incert')) motiu = 'incert';
  mostraResultat(cartes, motiu);
}
function mostraResultat(cartes, motiu) {
  let [kind, segell, titol, frase] = CASOS[motiu];
  let explica = frase();
  const falten = cartes.filter(c => c.codi !== 'acceptat' && c.codi !== 'incert'), molts = cartes.length > 1;
  if (molts && motiu !== 'acceptat') {
    explica = `${titol}. ${explica}`; kind = 'warning'; segell = 'A MITGES';
    titol = cartes.some(c => c.codi === 'acceptat') ? 'No han sortit tots' : 'No ha sortit cap correu confirmat';
  } else if (molts) { titol = 'Correus enviats'; explica = 'Ja van de camí.'; }
  else if (kind === 'error') explica += ' No ha sortit cap correu.';
  mata.dataset.kind = kind; $('#mata-t').textContent = segell;
  avisa(status, kind, titol, explica);
  if (molts) {
    status.append(crea('ul', {}, ...cartes.map(c => crea('li', {}, crea('span', { textContent: c.qui }),
      crea('b', { textContent: c.codi === 'acceptat' ? 'Enviat' : c.codi === 'incert' ? 'No se sap' : 'No ha sortit' })))));
    if (falten.length && motiu !== 'acceptat') {
      const torna = crea('button', { type: 'button', className: 'pill fosc petit', textContent: falten.length === 1 ? 'Envia el que falta' : `Envia els ${falten.length} que falten` });
      torna.addEventListener('click', () => envia(cartes));
      status.append(torna);
    }
  }
  status.focus();
}

formulari.addEventListener('submit', e => {
  e.preventDefault();
  if (enviant) return;
  const qui = destins();
  if (!qui.length) { $('#a-qui').focus(); return; }
  if (!comprova(compte ? REGLES.slice(1) : REGLES)) return;
  const clau = compte ? '' : clauApi.value.trim();
  clauApi.value = '';
  envia(qui.map(p => ({ qui: p.nom || p.correu, cos: { destinatari: p.correu, assumpte: ambNom(assumpte.value, p), text: ambNom(text.value, p) } })), clau);
});
addEventListener('beforeunload', e => { if (enviant) e.preventDefault(); });

/* ---------- clau API ---------- */
function oblidaClaus() { clauApi.value = ''; $('#clau-text').textContent = ''; $('#clau-nova').hidden = true; $('#clau-avis').textContent = ''; pintaClau(); }
addEventListener('pagehide', oblidaClaus);
function pintaClau() {
  const te = !!compte?.clau;
  $('#clau-estat').textContent = te ? 'Tens una clau activa. Si la perds o creus que algú l’ha vista, crea’n una altra: l’antiga deixarà de funcionar.' : 'Encara no tens cap clau activa.';
  $('#crea-clau').textContent = te ? 'Crea una clau nova' : 'Crea una clau';
  $('#anulla-clau').hidden = !te;
}
async function gestionaClau(metode, boto) {
  oblidaClaus(); boto.disabled = true;
  try {
    const r = await api(metode, '/clau');
    if (r.ok) {
      compte.clau = !!r.clau; pintaClau();
      $('#clau-text').textContent = r.clau || ''; $('#clau-nova').hidden = !r.clau;
      if (!r.clau) $('#clau-avis').textContent = 'Clau anul·lada. Ja no funciona.';
    } else if (r.estat !== 401) $('#clau-avis').textContent = r.error || 'No s’ha pogut fer el canvi. Torna-ho a provar.';
  } catch { $('#clau-avis').textContent = 'S’ha tallat la connexió. Si no veus cap clau, crea’n una altra.'; }
  boto.disabled = false;
}
$('#crea-clau').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (compte.clau && !await confirma('Vols crear una clau nova?', 'La clau actual deixarà de funcionar a l’instant. Hauràs de posar la nova a la teva web.', 'Crea una clau nova')) return;
  gestionaClau('POST', b);
});
$('#anulla-clau').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (await confirma('Vols anul·lar la clau?', 'La teva web deixarà d’enviar correus. Des d’aquí podràs continuar escrivint.', 'Anul·la la clau')) gestionaClau('DELETE', b);
});

/* ---------- inici ---------- */
// La portada i la guia es veuen de seguida. La resta espera a saber si hi ha sessió (vegeu arrencada.js).
const arrel = document.documentElement.classList, espera = arrel.contains('carregant-vista') && location.hash !== '#dev';
if (!espera) { arrel.remove('carregant-vista'); encamina(); }
try {
  const r = await api('GET', '');
  if (r.compte) await obreSessio(r.compte);
} catch { /* sense connexió es mostra la web pública */ }
arrel.remove('carregant', 'carregant-vista');
if (compte || espera) encamina();
