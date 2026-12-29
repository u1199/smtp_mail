// Contactes i grups. Es treballa en memòria i cada canvi es desa al compte.
import { $, api, compta, comprova, correuOk, crea, error, errorCorreu } from './eines.js';

// gent: [{ id, nom, correu }]   grups: [{ id, nom, qui: Set d'ids de gent }]
export const gent = [], grups = [];
export const grup = id => grups.find(g => g.id === id);
// Les persones d'un grup, o totes si l'id és 'tots'.
export function membres(id) {
  if (id === 'tots') return gent;
  return gent.filter(p => grup(id).qui.has(p.id));
}

let versio = 0;                 // la que té el servidor
let actual = 'tots';            // el grup que es veu
let cua = Promise.resolve();    // canvis que s'estan desant
const marcats = new Set();      // persones triades

// Ids provisionals (n1, n2…). El servidor hi posa els seus.
let seguent = 0;
const nouId = () => 'n' + ++seguent;
// Canvia el contingut sense crear una llista nova, perquè portal.js també la fa servir.
const posa = (llista, nova) => llista.splice(0, llista.length, ...nova);
const diu = (...que) => $('#avis-gent').replaceChildren(...que);

// Botó que sembla un enllaç.
function botoText(text, fes) {
  const b = crea('button', { type: 'button', className: 'textual', textContent: text });
  b.addEventListener('click', fes);
  return b;
}

/* ---------- carregar i desar ---------- */

// En tancar la sessió, ho esborra tot de la memòria.
export function buida() {
  posa(gent, []);
  posa(grups, []);
  marcats.clear();
  versio = 0;
  actual = 'tots';
  diu();
  $('#llista').value = $('#g-nom').value = '';
}
// Porta els contactes i els grups del servidor i substitueix els que hi havia en memòria.
export async function carrega() {
  const r = await api('GET', '/agenda');
  if (!r.ok) throw new Error();
  versio = r.versio;
  posa(gent, r.contactes);
  posa(grups, r.grups.map(g => ({ id: nouId(), nom: g.nom, qui: new Set(g.qui) })));
  actual = 'tots';
  marcats.clear();
  pinta();
}
// Envia tota l'agenda. Si el servidor la rebutja, torna a carregar la bona perquè es vegi el que hi ha desat de debò.
async function desaAra() {
  const r = await api('PUT', '/agenda', { versio, contactes: gent, grups: grups.map(g => ({ nom: g.nom, qui: [...g.qui] })) });
  if (r.ok) { versio = r.versio; return; }
  if (r.estat === 401) return;
  await carrega();
  if (r.estat === 409) diu('Has canviat els contactes en una altra pestanya. Aquí tens la versió actual: repeteix l’últim canvi.');
  else diu('No s’ha pogut desar l’últim canvi. Hi caben 500 contactes i 100 grups.');
}
// Els desats van en fila perquè cadascun porti la versió que ha deixat l'anterior.
function desa() {
  const repeteix = botoText('Torna-ho a provar', () => { diu(); desa(); });
  cua = cua.then(desaAra).catch(() => diu('No s’han desat els canvis: no hi ha connexió. ', repeteix));
}
// Després de cada canvi: pinta, avisa i desa.
function canviat(...missatge) { pinta(); diu(...missatge); desa(); }

/* ---------- pintar ---------- */

// Un grup de la columna, amb quantes persones té.
function botoGrup(g) {
  const b = crea('button', { type: 'button' }, crea('span', { textContent: g.nom }), crea('b', { textContent: membres(g.id).length }));
  if (g.id === actual) b.setAttribute('aria-current', 'true');
  b.addEventListener('click', () => obreGrup(g.id));
  return crea('li', {}, b);
}
// Torna a dibuixar els grups i les persones del grup que es veu.
export function pinta() {
  const tots = { id: 'tots', nom: 'Tots els contactes' }, obert = grup(actual) || tots, llista = membres(actual);
  $('#grups').replaceChildren(...[tots, ...grups].map(botoGrup));
  $('#grup-nom').textContent = obert.nom;
  $('#grup-n').textContent = compta(llista.length, 'persona', 'persones');
  $('#grup-accions').hidden = actual === 'tots';
  $('#escriu-grup').disabled = !llista.length;
  $('#persones').replaceChildren(...llista.map(fila));
  if (!llista.length) $('#persones').append(crea('li', { className: 'cap-ningu', textContent: 'Encara no hi ha ningú. Afegeix la primera persona aquí dalt.' }));
  pintaLot();
}
// Canvia el grup que es veu i oblida les persones marcades.
function obreGrup(id) {
  actual = id;
  marcats.clear();
  $('#f-reanomena').hidden = true;
  diu();
  pinta();
}

// Una persona de la llista.
function fila(p) {
  const qui = p.nom || p.correu;
  let sota = 'Sense nom';
  if (p.nom) sota = p.correu;
  const seus = grups.filter(g => g.qui.has(p.id)).map(g => g.nom).join(', ') || 'Sense grup';

  const casella = crea('input', { type: 'checkbox', checked: marcats.has(p.id), id: 'm-' + p.id });
  // Marcar una persona per afegir-la a un grup, treure-la o esborrar-la.
  casella.addEventListener('change', () => {
    if (casella.checked) marcats.add(p.id);
    else marcats.delete(p.id);
    pintaLot();
  });
  const nom = crea('label', { htmlFor: casella.id },
    crea('b', { textContent: qui }), crea('span', { textContent: sota }), crea('small', { textContent: seus }));
  const li = crea('li', {}, casella, nom);
  const edita = botoText('Edita', () => { const f = formulari(p); li.replaceChildren(f); f.elements[0].focus(); });
  edita.setAttribute('aria-label', 'Edita ' + qui);
  li.append(edita);
  return li;
}

// Formulari per editar una persona al mateix lloc on era.
function formulari(p) {
  const nom = crea('input', { value: p.nom, maxLength: 80, ariaLabel: 'Nom' });
  const correu = crea('input', { value: p.correu, type: 'email', maxLength: 254, ariaLabel: 'Correu' });
  const err = crea('p', { className: 'err' });
  const cancela = crea('button', { type: 'button', className: 'pill clar petit', textContent: 'Cancel·la' });
  cancela.addEventListener('click', pinta);
  const f = crea('form', { className: 'edita', noValidate: true }, nom, correu, err,
    crea('div', { className: 'junts' }, crea('button', { type: 'submit', className: 'pill fosc petit', textContent: 'Desa' }), cancela));
  // No deixa posar un correu que ja té un altre contacte.
  f.addEventListener('submit', e => {
    e.preventDefault();
    const nou = correu.value.trim();
    const repetit = gent.some(x => x !== p && x.correu.toLowerCase() === nou.toLowerCase());
    err.textContent = errorCorreu(nou);
    if (repetit) err.textContent = 'Ja hi ha un contacte amb aquest correu.';
    if (err.textContent) return;
    p.nom = nom.value.trim();
    p.correu = nou;
    canviat('Canvis desats.');
  });
  return f;
}

/* ---------- persones triades ---------- */

// Barra que surt quan hi ha persones marcades: quantes n'hi ha i a quins grups es poden posar.
function pintaLot() {
  const altres = grups.filter(g => g.id !== actual);
  $('#lot').hidden = !marcats.size;
  $('#lot-n').textContent = compta(marcats.size, 'triat', 'triats');
  $('#lot-grup').replaceChildren(...altres.map(g => crea('option', { value: g.id, textContent: g.nom })));
  $('#lot-grup').hidden = $('#lot-posa').hidden = !altres.length;
  $('#lot-treu').textContent = 'Treu-los del grup';
  if (actual === 'tots') $('#lot-treu').textContent = 'Esborra’ls';
}
// Afegeix les persones marcades al grup triat. Continuen també en els que ja eren.
$('#lot-posa').addEventListener('click', () => {
  const g = grup($('#lot-grup').value), n = marcats.size;
  marcats.forEach(id => g.qui.add(id));
  marcats.clear();
  canviat(`${compta(n, 'persona afegida', 'persones afegides')} a «${g.nom}».`);
});

// Botó «Desfés»: 'torna' és la funció que ho deixa com estava.
const desfes = torna => botoText('Desfés', () => { torna(); canviat('Fet, tot torna a ser com abans.'); });

// Treu les persones del grup o, si es veuen tots els contactes, les esborra. Guarda com estava tot per a «Desfés».
$('#lot-treu').addEventListener('click', () => {
  const ids = [...marcats], gentAbans = [...gent], quiAbans = grups.map(g => [g, new Set(g.qui)]);
  let fet, afectats;
  if (actual === 'tots') {
    fet = compta(ids.length, 'contacte esborrat', 'contactes esborrats');
    afectats = grups;
    posa(gent, gent.filter(p => !marcats.has(p.id)));
  } else {
    fet = compta(ids.length, 'persona treta del grup', 'persones tretes del grup');
    afectats = [grup(actual)];
  }
  for (const g of afectats) ids.forEach(id => g.qui.delete(id));
  marcats.clear();
  canviat(fet + '. ', desfes(() => {
    posa(gent, gentAbans);
    quiAbans.forEach(([g, qui]) => { g.qui = qui; });
  }));
});

/* ---------- grups ---------- */

// Retorna l'error del nom, o '' si és bo. 'propi' és el grup que es reanomena.
function errorGrup(nom, propi) {
  if (!nom) return 'Escriu un nom per al grup.';
  if (grups.some(g => g !== propi && g.nom.toLowerCase() === nom.toLowerCase())) return 'Ja tens un grup amb aquest nom.';
  return '';
}
// Crea un grup buit, l'obre i posa el cursor a la caixa d'afegir persones.
$('#nou-grup').addEventListener('submit', e => {
  e.preventDefault();
  const camp = $('#g-nom');
  if (!comprova([[camp, errorGrup]])) return;
  const g = { id: nouId(), nom: camp.value.trim(), qui: new Set() };
  grups.push(g);
  camp.value = '';
  obreGrup(g.id);
  desa();
  $('#llista').focus();
});
// Ensenya o amaga el formulari per canviar el nom.
$('#reanomena').addEventListener('click', () => {
  const f = $('#f-reanomena');
  f.hidden = !f.hidden;
  $('#nou-nom').value = grup(actual).nom;
  if (!f.hidden) $('#nou-nom').focus();
});
// Desa el nom nou si és bo.
$('#f-reanomena').addEventListener('submit', e => {
  e.preventDefault();
  const nom = $('#nou-nom').value.trim(), dolent = errorGrup(nom, grup(actual));
  if (dolent) { diu(dolent); return; }
  grup(actual).nom = nom;
  e.target.hidden = true;
  canviat('Nom canviat.');
});
// Esborra el grup, però no les persones. Es pot desfer.
$('#esborra-grup').addEventListener('click', () => {
  const i = grups.findIndex(g => g.id === actual), [g] = grups.splice(i, 1);
  obreGrup('tots');
  canviat(`Grup «${g.nom}» esborrat. Els contactes es conserven. `, desfes(() => grups.splice(i, 0, g)));
});
// Avisa portal.js, que obre la pantalla d'escriure amb aquest grup triat.
$('#escriu-grup').addEventListener('click', () => dispatchEvent(new CustomEvent('escriu-grup', { detail: actual })));

/* ---------- afegir persones: una per línia, «nom, correu» o només el correu ---------- */

// Parteix la línia per l'última coma, perquè el nom també en pot portar.
function llegeixLinia(linia) {
  const coma = linia.lastIndexOf(',');
  return { nom: linia.slice(0, Math.max(0, coma)).trim(), correu: linia.slice(coma + 1).trim() };
}
// Afegeix la persona, i també al grup que es veu. Retorna 'nova', 'anomenada' (ja hi era sense nom) o 'repetida'.
function afegeix({ nom, correu }) {
  const g = grup(actual);
  let p = gent.find(x => x.correu.toLowerCase() === correu.toLowerCase()), que = 'nova';
  if (!p) {
    p = { id: nouId(), nom, correu };
    gent.push(p);
  } else if (nom && !p.nom) {
    p.nom = nom;
    que = 'anomenada';
  } else if (!g || g.qui.has(p.id)) que = 'repetida';
  if (g) g.qui.add(p.id);
  return que;
}
// Afegeix les línies bones, deixa les dolentes i diu què ha passat amb cada mena.
$('#afegeix').addEventListener('submit', e => {
  e.preventDefault();
  const camp = $('#llista'), linies = camp.value.split('\n').map(l => l.trim()).filter(Boolean);
  if (!linies.length) { error(camp, 'Escriu almenys un correu.'); camp.focus(); return; }

  const n = { nova: 0, anomenada: 0, repetida: 0 }, dolentes = [];
  let motiu = '';
  for (const linia of linies) {
    const persona = llegeixLinia(linia);
    if (correuOk(persona.correu) && persona.nom.length <= 80) n[afegeix(persona)]++;
    else {
      dolentes.push(linia);
      motiu = errorCorreu(persona.correu) || 'El nom és massa llarg: hi caben 80 caràcters.';
    }
  }

  // Les línies dolentes es queden a la caixa per corregir-les.
  camp.value = dolentes.join('\n');
  if (dolentes.length > 1) motiu = `Hi ha ${dolentes.length} línies que no són vàlides. Són les que han quedat aquí: corregeix-les i torna-les a afegir.`;
  error(camp, motiu);

  // Resum: quantes persones són noves, quantes han rebut el nom i quantes ja hi eren.
  const fet = [];
  if (n.nova) fet.push(compta(n.nova, 'persona afegida', 'persones afegides'));
  if (n.anomenada) fet.push(compta(n.anomenada, 'nom posat', 'noms posats'));
  const frases = [];
  if (fet.length) frases.push(fet.join(' i ') + '.');
  if (n.repetida) frases.push(compta(n.repetida, 'ja hi era', 'ja hi eren') + '.');
  if (fet.length) canviat(frases.join(' '));
  else diu(frases.join(' '));
});
