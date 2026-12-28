// Contactes i grups. Es treballa en memòria i cada canvi es desa al compte.
import { $, api, compta, comprova, correuOk, crea, error, errorCorreu } from './eines.js';

export const gent = [], grups = [];
export const grup = id => grups.find(g => g.id === id);
export const membres = id => id === 'tots' ? gent : gent.filter(p => grup(id).qui.has(p.id));

let versio = 0, seg = 0, actual = 'tots', cua = Promise.resolve();
const marcats = new Set();
const nouId = () => 'n' + ++seg;
const posa = (llista, nova) => llista.splice(0, llista.length, ...nova);
const diu = (...que) => $('#avis-gent').replaceChildren(...que);
const enllac = (text, fes) => { const b = crea('button', { type: 'button', className: 'textual', textContent: text }); b.addEventListener('click', fes); return b; };

export function buida() { posa(gent, []); posa(grups, []); marcats.clear(); versio = 0; actual = 'tots'; diu(); $('#llista').value = $('#g-nom').value = ''; }
export async function carrega() {
  const r = await api('GET', '/agenda');
  if (!r.ok) throw new Error();
  versio = r.versio;
  posa(gent, r.contactes);
  posa(grups, r.grups.map(g => ({ id: nouId(), nom: g.nom, qui: new Set(g.qui) })));
  actual = 'tots'; marcats.clear();
  pinta();
}
// Els desats van en fila perquè cadascun porti la versió que ha deixat l'anterior.
function desa() {
  cua = cua.then(async () => {
    const r = await api('PUT', '/agenda', { versio, contactes: gent, grups: grups.map(g => ({ nom: g.nom, qui: [...g.qui] })) });
    if (r.ok) { versio = r.versio; return; }
    if (r.estat === 401) return;
    await carrega();
    diu(r.estat === 409 ? 'Has canviat els contactes en una altra pestanya. Aquí tens la versió actual: repeteix l’últim canvi.' : 'No s’ha pogut desar l’últim canvi. Hi caben 500 contactes i 100 grups.');
  }).catch(() => diu('No s’han desat els canvis: no hi ha connexió. ', enllac('Torna-ho a provar', () => { diu(); desa(); })));
}

export function pinta() {
  $('#grups').replaceChildren(...[{ id: 'tots', nom: 'Tots els contactes' }, ...grups].map(g => {
    const b = crea('button', { type: 'button' }, crea('span', { textContent: g.nom }), crea('b', { textContent: membres(g.id).length }));
    if (g.id === actual) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => obreGrup(g.id));
    return crea('li', {}, b);
  }));
  const tots = actual === 'tots', llista = membres(actual);
  $('#grup-nom').textContent = tots ? 'Tots els contactes' : grup(actual).nom;
  $('#grup-n').textContent = compta(llista.length, 'persona', 'persones');
  $('#grup-accions').hidden = tots;
  $('#escriu-grup').disabled = !llista.length;
  $('#persones').replaceChildren(...(llista.length ? llista.map(fila) : [crea('li', { className: 'cap-ningu', textContent: 'Encara no hi ha ningú. Afegeix la primera persona aquí dalt.' })]));
  pintaLot();
}
function obreGrup(id) { actual = id; marcats.clear(); $('#f-reanomena').hidden = true; diu(); pinta(); }
function canviat(...missatge) { pinta(); diu(...missatge); desa(); }

function fila(p) {
  const qui = p.nom || p.correu;
  const casella = crea('input', { type: 'checkbox', checked: marcats.has(p.id), id: 'm-' + p.id });
  casella.addEventListener('change', () => { marcats[casella.checked ? 'add' : 'delete'](p.id); pintaLot(); });
  const seus = grups.filter(g => g.qui.has(p.id)).map(g => g.nom).join(', ');
  const nom = crea('label', { htmlFor: casella.id }, crea('b', { textContent: qui }),
    crea('span', { textContent: p.nom ? p.correu : 'Sense nom' }), crea('small', { textContent: seus || 'Sense grup' }));
  const li = crea('li', {}, casella, nom);
  const edita = enllac('Edita', () => { const f = formulari(p); li.replaceChildren(f); f.elements[0].focus(); });
  edita.setAttribute('aria-label', 'Edita ' + qui);
  li.append(edita);
  if (actual !== 'tots') li.dataset.grup = '1';
  return li;
}
function formulari(p) {
  const nom = crea('input', { value: p.nom, maxLength: 80, ariaLabel: 'Nom' });
  const correu = crea('input', { value: p.correu, type: 'email', maxLength: 254, ariaLabel: 'Correu' });
  const err = crea('p', { className: 'err' });
  const cancela = crea('button', { type: 'button', className: 'pill clar petit', textContent: 'Cancel·la' });
  cancela.addEventListener('click', pinta);
  const f = crea('form', { className: 'edita', noValidate: true }, nom, correu, err,
    crea('div', { className: 'junts' }, crea('button', { type: 'submit', className: 'pill fosc petit', textContent: 'Desa' }), cancela));
  f.addEventListener('submit', e => {
    e.preventDefault();
    const nou = correu.value.trim();
    if (errorCorreu(nou)) { err.textContent = errorCorreu(nou); return; }
    if (gent.some(x => x !== p && x.correu.toLowerCase() === nou.toLowerCase())) { err.textContent = 'Ja hi ha un contacte amb aquest correu.'; return; }
    p.nom = nom.value.trim(); p.correu = nou;
    canviat('Canvis desats.');
  });
  return f;
}

/* Persones triades */
function pintaLot() {
  $('#lot').hidden = !marcats.size;
  $('#lot-n').textContent = compta(marcats.size, 'triat', 'triats');
  const altres = grups.filter(g => g.id !== actual);
  $('#lot-grup').replaceChildren(...altres.map(g => crea('option', { value: g.id, textContent: g.nom })));
  $('#lot-grup').hidden = $('#lot-posa').hidden = !altres.length;
  $('#lot-treu').textContent = actual === 'tots' ? 'Esborra’ls' : 'Treu-los del grup';
}
$('#lot-posa').addEventListener('click', () => {
  const g = grup($('#lot-grup').value), n = marcats.size;
  marcats.forEach(id => g.qui.add(id)); marcats.clear();
  canviat(`${compta(n, 'persona afegida', 'persones afegides')} a «${g.nom}».`);
});
$('#lot-treu').addEventListener('click', () => {
  const ids = [...marcats], tots = actual === 'tots', abans = [...gent], qui = grups.map(g => [g, new Set(g.qui)]);
  if (tots) { posa(gent, gent.filter(p => !marcats.has(p.id))); grups.forEach(g => ids.forEach(id => g.qui.delete(id))); }
  else ids.forEach(id => grup(actual).qui.delete(id));
  marcats.clear();
  const fet = tots ? compta(ids.length, 'contacte esborrat', 'contactes esborrats') : compta(ids.length, 'persona treta del grup', 'persones tretes del grup');
  canviat(fet + '. ', desfes(() => { posa(gent, abans); qui.forEach(([g, s]) => { g.qui = s; }); }));
});
const desfes = torna => enllac('Desfés', () => { torna(); canviat('Fet, tot torna a ser com abans.'); });

/* Grups */
const nomRepetit = (v, menys) => grups.some(g => g !== menys && g.nom.toLowerCase() === v.toLowerCase());
$('#nou-grup').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#g-nom');
  if (!comprova([[c, v => !v ? 'Escriu un nom per al grup.' : nomRepetit(v) ? 'Ja tens un grup amb aquest nom.' : '']])) return;
  const g = { id: nouId(), nom: c.value.trim(), qui: new Set() };
  grups.push(g); c.value = '';
  obreGrup(g.id); desa(); $('#llista').focus();
});
$('#reanomena').addEventListener('click', () => {
  const f = $('#f-reanomena'); f.hidden = !f.hidden;
  $('#nou-nom').value = grup(actual).nom;
  if (!f.hidden) $('#nou-nom').focus();
});
$('#f-reanomena').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#nou-nom').value.trim();
  if (!v || nomRepetit(v, grup(actual))) { diu(v ? 'Ja tens un grup amb aquest nom.' : 'Escriu un nom per al grup.'); return; }
  grup(actual).nom = v; e.target.hidden = true;
  canviat('Nom canviat.');
});
$('#esborra-grup').addEventListener('click', () => {
  const i = grups.findIndex(g => g.id === actual), [g] = grups.splice(i, 1);
  obreGrup('tots');
  canviat(`Grup «${g.nom}» esborrat. Els contactes es conserven. `, desfes(() => grups.splice(i, 0, g)));
});
$('#escriu-grup').addEventListener('click', () => dispatchEvent(new CustomEvent('escriu-grup', { detail: actual })));

/* Afegir persones: una per línia, «nom, correu» o només el correu */
$('#afegeix').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#llista'), dolentes = [];
  let repetides = 0, anomenades = 0, motiu = '';
  const linies = c.value.split('\n').map(l => l.trim()).filter(Boolean);
  if (!linies.length) { error(c, 'Escriu almenys un correu.'); c.focus(); return; }
  for (const linia of linies) {
    const coma = linia.lastIndexOf(','), correu = linia.slice(coma + 1).trim(), nom = coma < 0 ? '' : linia.slice(0, coma).trim();
    if (!correuOk(correu) || nom.length > 80) { dolentes.push(linia); motiu = errorCorreu(correu) || 'El nom és massa llarg: hi caben 80 caràcters.'; continue; }
    let p = gent.find(x => x.correu.toLowerCase() === correu.toLowerCase());
    if (p && nom && !p.nom) { p.nom = nom; anomenades++; if (actual !== 'tots') grup(actual).qui.add(p.id); continue; }
    if (p && (actual === 'tots' || grup(actual).qui.has(p.id))) { repetides++; continue; }
    if (!p) { p = { id: nouId(), nom, correu }; gent.push(p); }
    if (actual !== 'tots') grup(actual).qui.add(p.id);
  }
  c.value = dolentes.join('\n');
  error(c, dolentes.length > 1 ? `Hi ha ${dolentes.length} línies que no són vàlides. Són les que han quedat aquí: corregeix-les i torna-les a afegir.` : motiu);
  const n = linies.length - dolentes.length - repetides - anomenades, jaHiEren = repetides ? ` ${compta(repetides, 'ja hi era', 'ja hi eren')}.` : '';
  const fet = [n && compta(n, 'persona afegida', 'persones afegides'), anomenades && compta(anomenades, 'nom posat', 'noms posats')].filter(Boolean);
  if (fet.length) canviat(fet.join(' i ') + '.' + jaHiEren); else diu(jaHiEren.trim());
});
