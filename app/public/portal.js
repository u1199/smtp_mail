'use strict';
const form = document.querySelector('#send-form');
const status = document.querySelector('#status');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  const input = document.querySelector('#api-key');
  const key = input.value;
  input.value = '';
  button.disabled = true;
  status.dataset.kind = 'pending'; status.textContent = 'Enviant el missatge…';
  try {
    const response = await fetch('/api/enviar', { method: 'POST', cache: 'no-store', credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ destinatari: form.elements.destinatari.value, assumpte: form.elements.assumpte.value, text: form.elements.text.value }) });
    const data = await response.json();
    status.dataset.kind = response.ok ? 'success' : 'error';
    status.textContent = response.ok ? data.missatge : data.error || 'No s’ha pogut processar la petició.';
  } catch { status.dataset.kind = 'error'; status.textContent = 'No s’ha pogut confirmar l’enviament. Comprova la connexió i consulta l’operador abans de repetir-lo.'; }
  finally { button.disabled = false; status.focus(); }
});
window.addEventListener('pagehide', () => { document.querySelector('#api-key').value = ''; });
