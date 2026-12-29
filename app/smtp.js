'use strict';
// Connexió de l'API amb Haraka. Sempre xifrada i comprovant el certificat.
const nodemailer = require('nodemailer');

// 'ca' només el fan servir els tests, amb un certificat de prova.
function createTransport(env = process.env, ca) {
  if (!env.SMTP_USER || !env.SMTP_PASSWORD || !env.SMTP_SERVERNAME) throw new Error('SMTP configuration missing');
  return nodemailer.createTransport({
    host: env.SMTP_HOST || '127.0.0.1', port: Number(env.SMTP_PORT || 587),
    secure: false, requireTLS: true, auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2', servername: env.SMTP_SERVERNAME, ...(ca ? { ca } : {}) },
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 15000,
    logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
  });
}
module.exports = { createTransport };
