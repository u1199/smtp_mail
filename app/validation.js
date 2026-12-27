'use strict';
const { mailbox } = require('../base-haraka/plugins/client_policy');
function validMessage(body) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(k => ['destinatari', 'assumpte', 'text', 'remitent'].includes(k)) &&
    mailbox(body.destinatari) && (body.remitent === undefined || mailbox(body.remitent)) &&
    typeof body.assumpte === 'string' && body.assumpte.trim().length > 0 && body.assumpte.length <= 200 && !/[\r\n\x00]/.test(body.assumpte) &&
    typeof body.text === 'string' && body.text.trim().length > 0 && Buffer.byteLength(body.text) <= 100000 && !body.text.includes('\0');
}
module.exports = { mailbox, validMessage };
