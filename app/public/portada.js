// Portada i pàgina de desenvolupadors: només animació i exemples, no envia res.
import { $, crea, espera } from './eines.js';

// Hi ha qui té l'ordinador configurat per veure menys animacions.
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const entre = (min, x, max) => Math.max(min, Math.min(max, x));

/* ---------- el sobre avança amb el desplaçament de la pàgina ---------- */
const ruta = $('#ruta'), carter = $('#carter');
const passos = [...document.querySelectorAll('.passos li')], llocs = [...document.querySelectorAll('.lloc')];
// pos: on és el sobre, de 0 a 100. Les parades són 0, 50 i 100.
let pos = 0, bucle = 0, abans = 0;

// Quina parada toca il·luminar (0, 1 o 2), o -1 si el sobre va de camí.
function paradaDe(v) {
  if (v <= 6) return 0;
  if (v >= 43 && v <= 57) return 1;
  if (v >= 94) return 2;
  return -1;
}
// Píxels des de l'esquerra. Mesura el centre de cada dibuix perquè el sobre hi quedi just a sota a qualsevol pantalla.
function posicioX(v) {
  const esquerra = ruta.getBoundingClientRect().left;
  const centres = llocs.map(l => { const r = l.getBoundingClientRect(); return r.left + r.width / 2 - esquerra; });
  const tram = Math.min(1, Math.floor(v / 50)); // 0: de la primera parada a la segona. 1: de la segona a la tercera.
  return centres[tram] + (centres[tram + 1] - centres[tram]) * (v - tram * 50) / 50;
}
// Dibuixa el sobre a la posició v, inclinat 'gir' graus.
function posaSobre(v, gir) {
  const x = posicioX(v);
  const salt = Math.abs(Math.sin(v % 50 / 50 * Math.PI * 2)) * 26; // dos salts entre parada i parada
  let alt = 1;
  if (Math.abs(gir) > 1) alt = 1 - Math.max(0, 6 - salt) * .02; // en tocar a terra s'aixafa una mica
  carter.style.transform = `translate(calc(${x}px - 58.33%), ${-salt}px) rotate(${gir}deg) scale(${2 - alt}, ${alt})`;
  $('#ombra').style.transform = `translateX(calc(${x}px - 50%)) scale(${1 - salt / 60})`;
  carter.classList.toggle('corre', gir > 3);
  carter.classList.toggle('te', v >= 49);
  const parada = paradaDe(v);
  ruta.dataset.parada = parada;
  passos.forEach((li, i) => li.classList.toggle('ara', i === parada));
}
// Sempre és una de les tres parades: així, quan deixes de baixar, el sobre queda centrat. L'última arriba quan la bústia encara es veu.
function objectiu() {
  if (quiet.matches) return 100;
  const y = $('.pista').getBoundingClientRect().bottom, inici = innerHeight * .97;
  const alturaRuta = 68 + $('.llocs').offsetHeight * 1.05 + $('.pista').offsetHeight;
  const final = entre(innerHeight * .46, alturaRuta, innerHeight * .64);
  const avanc = (inici - y) / (inici - final);
  if (avanc < .34) return 0;
  if (avanc < .7) return 50;
  return 100;
}
// Un fotograma: s'acosta a la parada i s'atura quan hi arriba.
function mou(ara) {
  const falta = objectiu() - pos;
  if (Math.abs(falta) < .1 || quiet.matches) {
    pos += falta;
    posaSobre(pos, 0);
    bucle = abans = 0;
    return;
  }
  let temps = 16;
  if (abans) temps = Math.min(100, ara - abans);
  abans = ara;
  const pas = falta * (1 - Math.exp(-temps / 170));
  pos += pas;
  posaSobre(pos, entre(-14, pas / temps * 90, 14));
  bucle = requestAnimationFrame(mou);
}
// Engega l'animació només si no n'hi ha cap en marxa.
export function avanca() {
  if (!bucle && !$('#v-inici').hidden) bucle = requestAnimationFrame(mou);
}
addEventListener('scroll', avanca, { passive: true });
addEventListener('resize', avanca);

/* ---------- exemple de la reserva: una simulació, no fa cap petició ---------- */
const linies = llista => llista.map(l => crea('span', { className: 'linia', textContent: l }));
const PETICIO = ['POST /api/enviar', '{', '  "destinatari": "marta@exemple.cat",', '  "assumpte": "Taula reservada",', '  "text": "Marta, t’esperem', '    divendres a les 21 h."', '}'];
const RESPOSTA = ['200', '{', '  "estat": "acceptat",', '  "missatge": "Missatge acceptat', '    pel servidor SMTP. El lliurament', '    encara no està confirmat."', '}'];
// Escriu la petició línia per línia i, després d'una pausa, la resposta.
$('#reserva').addEventListener('click', async e => {
  const boto = e.currentTarget, peticio = $('#pet'), resposta = $('#resp');
  boto.disabled = true;
  peticio.replaceChildren();
  resposta.replaceChildren(crea('i', { textContent: 'Esperant la petició…' }));
  for (const l of linies(PETICIO)) {
    peticio.append(l);
    if (!quiet.matches) await espera(170);
  }
  resposta.replaceChildren(crea('i', { textContent: 'La Remesa ho comprova…' }));
  await espera(900);
  resposta.replaceChildren(...linies(RESPOSTA));
  boto.textContent = 'Torna-ho a veure';
  boto.disabled = false;
});

/* ---------- taula de respostes de l'API: [codi, color, què vol dir, què has de fer] ---------- */
const CODIS = [
  ['200', 'c2', 'Acceptat. No confirma que hagi arribat a la bústia.', 'Res, ja està.'],
  ['400', 'c4', 'Falta alguna dada o està mal escrita.', 'Revisa l’adreça, l’assumpte, el text i els fitxers.'],
  ['401', 'c4', 'La clau no hi és, està malament o s’ha anul·lat.', 'Comprova la clau.'],
  ['403', 'c4', 'El compte està suspès o l’adreça de sortida no està autoritzada.', 'Parla amb l’operador.'],
  ['413', 'c4', 'La petició pesa més de 8 MB.', 'Treu algun fitxer o escurça el text.'],
  ['429', 'c5', 'Has arribat al límit per minut o per dia.', 'Espera els segons que diu Retry-After.'],
  ['503', 'c5', 'El servei no respon o no sabem si ha sortit.', 'No ho repeteixis automàticament.']
];
$('#codis').replaceChildren(...CODIS.map(([codi, color, que, fes]) => crea('tr', {},
  crea('td', { textContent: codi, className: color }), crea('td', { textContent: que }), crea('td', { textContent: fes }))));

/* ---------- pestanyes del codi ---------- */
const tabs = [...document.querySelectorAll('[role=tab]')];
// Activa una pestanya i ensenya només el seu codi.
function obre(tab) {
  for (const t of tabs) {
    const activa = t === tab;
    t.setAttribute('aria-selected', String(activa));
    t.tabIndex = -1; // amb el tabulador només s'arriba a l'activa
    if (activa) t.tabIndex = 0;
    $('#' + t.getAttribute('aria-controls')).hidden = !activa;
  }
}
// Es canvia de pestanya amb un clic o amb les fletxes del teclat.
tabs.forEach((t, i) => {
  t.addEventListener('click', () => obre(t));
  t.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const altra = tabs[(i + 1) % tabs.length]; // només n'hi ha dues
    obre(altra);
    altra.focus();
  });
});
// Copia el codi de la pestanya oberta i ho diu al botó durant dos segons.
$('#copia').addEventListener('click', async e => {
  const boto = e.currentTarget;
  try {
    await navigator.clipboard.writeText($('[role=tabpanel]:not([hidden]) pre').textContent);
    boto.textContent = 'Copiat';
  } catch { boto.textContent = 'No s’ha pogut copiar'; }
  await espera(2000);
  boto.textContent = 'Copia el codi';
});
