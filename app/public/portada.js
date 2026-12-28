// Portada i pàgina de desenvolupadors: només animació i exemples, no envia res.
import { $, crea, espera } from './eines.js';

const quiet = matchMedia('(prefers-reduced-motion: reduce)');

/* El sobre avança amb el desplaçament de la pàgina */
const ruta = $('#ruta'), carter = $('#carter'), passos = [...document.querySelectorAll('.passos li')], llocs = [...document.querySelectorAll('.lloc')];
let pos = 0, bucle = 0, abans = 0;

function posaSobre(v, gir) {
  const salt = Math.abs(Math.sin(v % 50 / 50 * Math.PI * 2)) * 26;
  // Es mesura el centre de cada dibuix perquè el sobre hi quedi just a sota a qualsevol pantalla.
  const esq = ruta.getBoundingClientRect().left;
  const [a, b, c] = llocs.map(l => { const r = l.getBoundingClientRect(); return r.left + r.width / 2 - esq; });
  const x = v < 50 ? a + (b - a) * v / 50 : b + (c - b) * (v - 50) / 50;
  const aixafa = Math.abs(gir) > 1 ? 1 - Math.max(0, 6 - salt) * .02 : 1;
  carter.style.transform = `translate(calc(${x}px - 58.33%), ${-salt}px) rotate(${gir}deg) scale(${2 - aixafa}, ${aixafa})`;
  $('#ombra').style.transform = `translateX(calc(${x}px - 50%)) scale(${1 - salt / 60})`;
  carter.classList.toggle('corre', gir > 3);
  carter.classList.toggle('te', v >= 49);
  const p = v <= 6 ? 0 : v < 43 ? 1 : v <= 57 ? 2 : v < 94 ? 3 : 4;
  ruta.dataset.parada = p % 2 ? '' : p / 2;
  passos.forEach((li, i) => li.classList.toggle('ara', i * 2 === p));
}
// Sempre és una de les tres parades: així, quan deixes de baixar, el sobre queda centrat. L'última arriba quan la bústia encara es veu.
function objectiu() {
  if (quiet.matches) return 100;
  const y = $('.pista').getBoundingClientRect().bottom, inici = innerHeight * .97;
  const final = Math.min(innerHeight * .64, Math.max(innerHeight * .46, 68 + $('.llocs').offsetHeight * 1.05 + $('.pista').offsetHeight));
  const entre = x => Math.max(0, Math.min(1, x));
  const q = entre((inici - y) / (inici - final));
  return q < .34 ? 0 : q < .7 ? 50 : 100;
}
function mou(ara) {
  const dt = Math.min(100, abans ? ara - abans : 16), d = objectiu() - pos;
  abans = ara;
  if (Math.abs(d) < .1) { pos += d; posaSobre(pos, 0); bucle = abans = 0; return; }
  const pas = quiet.matches ? d : d * (1 - Math.exp(-dt / 170));
  pos += pas;
  posaSobre(pos, Math.max(-14, Math.min(14, pas / dt * 90)));
  bucle = requestAnimationFrame(mou);
}
export const avanca = () => { if (!bucle && !$('#v-inici').hidden) bucle = requestAnimationFrame(mou); };
addEventListener('scroll', avanca, { passive: true });
addEventListener('resize', avanca);

/* Exemple de la reserva: una simulació, no fa cap petició */
const linies = llista => llista.map(l => crea('span', { className: 'linia', textContent: l }));
const PETICIO = ['POST /api/enviar', '{', '  "destinatari": "marta@exemple.cat",', '  "assumpte": "Taula reservada",', '  "text": "Marta, t’esperem', '    divendres a les 21 h."', '}'];
const RESPOSTA = ['200', '{', '  "estat": "acceptat",', '  "missatge": "Missatge acceptat', '    pel servidor SMTP. El lliurament', '    encara no està confirmat."', '}'];
$('#reserva').addEventListener('click', async e => {
  const b = e.currentTarget, pet = $('#pet'), resp = $('#resp');
  b.disabled = true;
  pet.replaceChildren();
  resp.replaceChildren(crea('i', { textContent: 'Esperant la petició…' }));
  for (const l of linies(PETICIO)) { pet.append(l); await espera(quiet.matches ? 0 : 170); }
  resp.replaceChildren(crea('i', { textContent: 'La Remesa ho comprova…' }));
  await espera(900);
  resp.replaceChildren(...linies(RESPOSTA));
  b.textContent = 'Torna-ho a veure';
  b.disabled = false;
});

const CODIS = [
  ['200', 'c2', 'Acceptat. No confirma que hagi arribat a la bústia.', 'Res, ja està.'],
  ['400', 'c4', 'Falta alguna dada o està mal escrita.', 'Revisa l’adreça, l’assumpte i el text.'],
  ['401', 'c4', 'La clau no hi és, està malament o s’ha anul·lat.', 'Comprova la clau.'],
  ['403', 'c4', 'El compte està suspès o l’adreça de sortida no està autoritzada.', 'Parla amb l’operador.'],
  ['413', 'c4', 'La petició pesa més de 128 KiB.', 'Escurça el text.'],
  ['429', 'c5', 'Has arribat al límit per minut o per dia.', 'Espera els segons que diu Retry-After.'],
  ['503', 'c5', 'El servei no respon o no sabem si ha sortit.', 'No ho repeteixis automàticament.']
];
$('#codis').replaceChildren(...CODIS.map(([codi, color, que, fes]) => crea('tr', {},
  crea('td', { textContent: codi, className: color }), crea('td', { textContent: que }), crea('td', { textContent: fes }))));

/* Pestanyes del codi */
const tabs = [...document.querySelectorAll('[role=tab]')];
function obre(tab) {
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    $('#' + t.getAttribute('aria-controls')).hidden = t !== tab;
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => obre(t));
  t.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const altra = tabs[(i + 1) % tabs.length]; // només n'hi ha dues
    obre(altra); altra.focus();
  });
});
$('#copia').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText($('[role=tabpanel]:not([hidden]) pre').textContent); b.textContent = 'Copiat'; }
  catch { b.textContent = 'No s’ha pogut copiar'; }
  await espera(2000);
  b.textContent = 'Copia el codi';
});
