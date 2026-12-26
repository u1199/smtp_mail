'use strict';
function mailbox(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  return parts.length === 2 && parts[0].length <= 64 &&
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(parts[0]) &&
    parts[1].length <= 253 && parts[1].split('.').length >= 2 &&
    parts[1].split('.').every(p => /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(p));
}
function validMessage(body) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(k => ['destinatari', 'assumpte', 'text', 'remitent'].includes(k)) &&
    mailbox(body.destinatari) && (body.remitent === undefined || mailbox(body.remitent)) &&
    typeof body.assumpte === 'string' && body.assumpte.trim().length > 0 && body.assumpte.length <= 200 && !/[\r\n\x00]/.test(body.assumpte) &&
    typeof body.text === 'string' && body.text.trim().length > 0 && Buffer.byteLength(body.text) <= 100000 && !body.text.includes('\0');
}
module.exports = { mailbox, validMessage };
