// Fitxers adjunts del correu que s'està escrivint. Es queden al navegador fins que s'envia.
import { $, compta, crea, error } from './eines.js';

// Els mateixos límits que app/validation.js, que ho torna a comprovar tot al servidor.
const MAX_FITXERS = 10, MAX_BYTES = 5 * 1024 * 1024;
const FOTO_GRAN = 700 * 1024, COSTAT_MAXIM = 1600; // les fotos més grans es redueixen
const TIPUS = /\.(jpe?g|png|gif|webp|heic|pdf|txt|csv|docx?|xlsx?|pptx?|odt|ods|odp)$/i;

// [{ nom, contingut (en base64), mida (bytes) }]
export const adjunts = [];
const canviat = () => { pinta(); dispatchEvent(new Event('adjunts')); };

export function buidaAdjunts() {
  adjunts.length = 0;
  error($('#fitxers'), '');
  pinta();
}

// 2300000 -> «2,2 MB»
function mida(bytes) {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString('ca-ES', { maximumFractionDigits: 1 })} MB`;
}

// Torna a dibuixar la llista de fitxers, cadascun amb el seu botó per treure'l.
function pinta() {
  $('#adjunts').replaceChildren(...adjunts.map(a => {
    const treu = crea('button', { type: 'button', className: 'textual', textContent: 'Treu' });
    treu.setAttribute('aria-label', 'Treu ' + a.nom);
    treu.addEventListener('click', () => {
      adjunts.splice(adjunts.indexOf(a), 1);
      error($('#fitxers'), '');
      canviat();
    });
    return crea('li', {}, crea('span', { textContent: a.nom }), crea('small', { textContent: mida(a.mida) }), treu);
  }));
}

// Fa més petita una foto de mòbil, i passa a JPG els formats poc habituals. Si el navegador no la sap obrir, la deixa com està.
async function redueix(fitxer) {
  const esFoto = fitxer.type.startsWith('image/') && fitxer.type !== 'image/gif'; // un GIF perdria l'animació
  if (!esFoto || (TIPUS.test(fitxer.name) && fitxer.size < FOTO_GRAN)) return fitxer;
  try {
    const foto = await createImageBitmap(fitxer);
    const escala = Math.min(1, COSTAT_MAXIM / Math.max(foto.width, foto.height));
    const llenc = crea('canvas', { width: Math.round(foto.width * escala), height: Math.round(foto.height * escala) });
    const pinzell = llenc.getContext('2d');
    pinzell.fillStyle = '#fff'; // el JPEG no té transparència
    pinzell.fillRect(0, 0, llenc.width, llenc.height);
    pinzell.drawImage(foto, 0, 0, llenc.width, llenc.height);
    const petita = await new Promise(fet => llenc.toBlob(fet, 'image/jpeg', .85));
    if (petita && (petita.size < fitxer.size || !TIPUS.test(fitxer.name))) return new File([petita], fitxer.name.replace(/\.\w+$/, '') + '.jpg');
  } catch { /* es queda l'original */ }
  return fitxer;
}

// Llegeix el fitxer en base64, que és com viatja dins del JSON.
function llegeix(fitxer) {
  return new Promise((fet, falla) => {
    const lector = new FileReader();
    lector.onload = () => fet(lector.result.split(',')[1] || '');
    lector.onerror = falla;
    lector.readAsDataURL(fitxer);
  });
}

// Treu del nom el que el servidor no accepta. Escurça pel davant per no perdre l'extensió.
const netejaNom = nom => nom.replace(/[\\/:*?"<>|\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '-').slice(-100);

// Afegeix un fitxer. Retorna el motiu si no pot, o '' si ha anat bé.
async function afegeix(original) {
  const fitxer = await redueix(original);
  if (!TIPUS.test(fitxer.name)) return `«${original.name}» no es pot adjuntar. Pots enviar fotos, PDF, documents, fulls de càlcul i presentacions.`;
  if (!original.size) return `«${original.name}» és buit.`;
  if (adjunts.length >= MAX_FITXERS) return `Com a màxim hi caben ${compta(MAX_FITXERS, 'fitxer', 'fitxers')}.`;
  const total = adjunts.reduce((suma, a) => suma + a.mida, fitxer.size);
  if (total > MAX_BYTES) return `«${original.name}» no hi cap: entre tots els fitxers poden fer 5 MB.`;
  try {
    adjunts.push({ nom: netejaNom(fitxer.name), contingut: await llegeix(fitxer), mida: fitxer.size });
  } catch { return `No s’ha pogut llegir «${original.name}».`; }
  return '';
}

// Els dos botons, fotos i fitxers, fan el mateix.
async function afegeixTriats(e) {
  const camp = e.currentTarget, triats = [...camp.files], botons = [$('#fotos'), $('#fitxers'), $('#enviar')];
  camp.value = ''; // així es pot tornar a triar el mateix fitxer
  for (const b of botons) b.disabled = true;
  let motiu = '';
  for (const fitxer of triats) motiu = await afegeix(fitxer) || motiu;
  for (const b of botons) b.disabled = false;
  error($('#fitxers'), motiu);
  canviat();
}
$('#fotos').addEventListener('change', afegeixTriats);
$('#fitxers').addEventListener('change', afegeixTriats);
