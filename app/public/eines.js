// Peces petites que fan servir totes les pantalles.
// $('#id') és una drecera de document.querySelector('#id').
export const $ = s => document.querySelector(s);
// Pausa: await espera(1000) espera un segon.
export const espera = ms => new Promise(r => setTimeout(r, ms));
// compta(2, 'persona', 'persones') -> «2 persones»
export function compta(n, un, molts) {
  if (n === 1) return `${n} ${un}`;
  return `${n} ${molts}`;
}

// Crea elements sempre amb textContent: res del servidor ni de l'usuari no s'interpreta com a HTML.
export function crea(tag, props = {}, ...fills) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...fills);
  return el;
}

// Mateixes regles que el servidor (client_policy.js).
export function correuOk(v) {
  const [local, domini, sobra] = v.split('@');
  return v.length <= 254 && !!local && !!domini && sobra === undefined && local.length <= 64 &&
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(local) && domini.includes('.') &&
    domini.split('.').every(x => /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(x));
}

// Diu què falla exactament: no és el mateix deixar-lo buit que escriure'l malament.
export function errorCorreu(v) {
  if (!v) return 'Escriu un correu electrònic.';
  if (correuOk(v)) return '';
  if (/[\s,;]/.test(v)) return 'Aquest correu no és vàlid: escriu una sola adreça, sense espais ni comes.';
  if (!v.includes('@')) return 'Aquest correu no és vàlid: hi falta l’arrova (@).';
  if (!v.split('@').pop().includes('.')) return 'Aquest correu no és vàlid: hi falta el final, com .cat o .com.';
  return 'Aquest correu no és vàlid. Ha de ser com persona@exemple.cat.';
}

// Posa el nom de cada persona allà on hi ha {{nom}}. També entén {{ Nom }}, {{name}}, {nom} o [nom].
const NOM = '(?:\\{\\{?|\\[\\[?)\\s*(?:nom|name|nombre)\\s*(?:\\}\\}?|\\]\\]?)';
export const teNom = t => new RegExp(NOM, 'i').test(t);
// El nom es passa com a funció: si portés un «$», replace el llegiria com una ordre.
export function posaNom(t, nom) {
  if (nom) return t.replace(new RegExp(NOM, 'gi'), () => nom);
  // Sense nom, que no quedi «Hola , demà» ni una coma al principi de la línia.
  const alPrincipi = new RegExp('^' + NOM + '[ ,:]*(.?)', 'gim'), alMig = new RegExp(' ?' + NOM, 'gi');
  return t.replace(alPrincipi, (_, lletra) => lletra.toUpperCase()).replace(alMig, '');
}

// Escriu l'error sota el camp i el marca en vermell. Retorna true si no n'hi ha.
export function error(el, msg) {
  $('#' + el.id + '-err').textContent = msg;
  el.setAttribute('aria-invalid', String(!!msg));
  return !msg;
}
// Cada regla és [camp, funció que retorna l'error o '']. Porta el focus al primer camp dolent.
export function comprova(regles) {
  const dolent = regles.map(([el, regla]) => error(el, regla(el.value.trim()))).indexOf(false);
  if (dolent >= 0) regles[dolent][0].focus();
  return dolent < 0;
}
// Un cop marcat l'error, es torna a mirar mentre s'escriu: així desapareix quan ja està bé.
export function revisaEnEscriure(regles) {
  for (const [el, regla] of regles) {
    el.addEventListener('input', () => {
      if (el.getAttribute('aria-invalid') === 'true') error(el, regla(el.value.trim()));
    });
  }
}

// Missatge de color dins d'una caixa. kind: success, error, warning o pending.
export function avisa(caixa, kind, titol, text) {
  caixa.dataset.kind = kind;
  caixa.replaceChildren(crea('strong', { textContent: titol }), crea('span', { textContent: text }));
}
// Bloqueja el botó i hi posa una rodeta. Sense text, el deixa com estava.
export function ocupat(boto, text) {
  boto.disabled = !!text;
  if (text) {
    boto.dataset.text = boto.textContent;
    boto.replaceChildren(crea('span', { className: 'roda' }), text);
  } else boto.textContent = boto.dataset.text;
}

// Finestra de «Segur que…?». Retorna true si es diu que sí.
export function confirma(titol, text, boto) {
  const d = $('#confirma');
  $('#t-confirma').textContent = titol;
  $('#confirma-text').textContent = text;
  $('#confirma-si').textContent = boto;
  d.returnValue = 'no';
  d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'si'), { once: true }));
}

// Crida a l'API del compte. La sessió va en una galeta HttpOnly que aquest codi no pot llegir.
export async function api(metode, ruta, cos = {}) {
  const opcions = { method: metode, cache: 'no-store' };
  if (metode !== 'GET') {
    opcions.headers = { 'Content-Type': 'application/json' };
    opcions.body = JSON.stringify(cos);
  }
  const r = await fetch('/api/compte' + ruta, opcions);
  const dades = await r.json().catch(() => ({})); // nginx pot respondre un error en HTML
  if (dades.codi === 'sessio') dispatchEvent(new Event('sessio-caducada'));
  return { ...dades, ok: r.ok, estat: r.status };
}
