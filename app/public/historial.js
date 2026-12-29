// Pantalla de l'historial: els correus que ja s'han enviat des del compte.
import { $, api, compta, crea } from './eines.js';
import { gent } from './agenda.js';

const ESTATS = { acceptat: 'Enviat', incert: 'No se sap' }; // la resta: «No ha sortit»
let pagina = 0;
let torn = 0; // si es torna a carregar abans d'acabar, la resposta vella no es pinta

// En tancar la sessió, treu l'historial de la pàgina.
export function buidaHistorial() {
  torn++;
  $('#enviaments').replaceChildren();
  $('#mes-historial').hidden = true;
  $('#avis-historial').textContent = '';
}

// Nom i correu si és a l'agenda; si no, només el correu.
function nomDe(correu) {
  const conegut = gent.find(p => p.correu.toLowerCase() === correu.toLowerCase());
  if (conegut?.nom) return `${conegut.nom} (${correu})`;
  return correu;
}
// El color de l'estat el posa el CSS segons el codi.
function etiqueta(codi, text) {
  const e = crea('b', { className: 'estat', textContent: text });
  e.dataset.codi = codi;
  return e;
}
// Un sol correu: el seu estat. Un grup: quants n'han sortit.
function resum(correus) {
  if (correus.length === 1) return etiqueta(correus[0].codi, ESTATS[correus[0].codi] || 'No ha sortit');
  const enviats = correus.filter(c => c.codi === 'acceptat').length;
  if (enviats === correus.length) return etiqueta('acceptat', 'Enviats tots');
  return etiqueta('incert', `Enviats ${enviats} de ${correus.length}`);
}

// Un enviament. Si és a un grup, també la llista de persones.
function fila({ quan, assumpte, grup, adjunts, correus }) {
  let per = nomDe(correus[0].destinatari);
  if (grup) per = `Grup «${grup}» (${compta(correus.length, 'persona', 'persones')})`;
  const li = crea('li', {},
    crea('div', { className: 'env-cap' }, crea('h2', { textContent: assumpte }), resum(correus)),
    crea('p', { textContent: 'Per a ' + per }),
    crea('p', { className: 'ajuda', textContent: new Date(quan).toLocaleString('ca-ES', { dateStyle: 'long', timeStyle: 'short' }) }));
  if (adjunts.length) li.append(crea('p', { className: 'ajuda', textContent: 'Fitxers: ' + adjunts.join(', ') }));
  if (grup) li.append(crea('details', {}, crea('summary', { textContent: 'Mostra les persones' }),
    crea('ul', {}, ...correus.map(c => crea('li', {}, crea('span', { textContent: nomDe(c.destinatari) }), etiqueta(c.codi, ESTATS[c.codi] || 'No ha sortit'))))));
  return li;
}

// Afegeix la pàgina següent al final de la llista.
async function carrega() {
  const meu = ++torn, avis = $('#avis-historial'), mes = $('#mes-historial');
  mes.disabled = true;
  try {
    const r = await api('GET', '/historial?pagina=' + pagina);
    if (meu !== torn) return;
    if (!r.ok) throw new Error();
    avis.textContent = '';
    $('#enviaments').append(...r.enviaments.map(fila));
    mes.hidden = !r.mes;
    if (!pagina && !r.enviaments.length) avis.textContent = 'Encara no has enviat cap correu.';
    pagina++;
  } catch { if (meu === torn) avis.textContent = 'No s’ha pogut carregar l’historial. Torna-ho a provar.'; }
  mes.disabled = false;
}
// Obre la pantalla sempre des del principi.
export function obreHistorial() {
  buidaHistorial();
  pagina = 0;
  $('#avis-historial').textContent = 'Carregant…';
  carrega();
}
$('#mes-historial').addEventListener('click', carrega);
