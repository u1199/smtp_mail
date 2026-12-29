'use strict';
// Plugin de Haraka: comprova qui es connecta i, a cada pas del correu, si el pot enviar.
// Les normes són a client_policy.js, que també fa servir l'API.
const crypto = require('node:crypto');
const policy = require('./client_policy');
const local = connection => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(connection.remote.ip);

// Haraka el crida en arrencar. Diu quina funció va a cada pas; -100 vol dir abans que els altres plugins.
exports.register = function () {
    this.inherits('auth/auth_base');
    this.blankout_password = true;
    this.register_hook('mail', 'policy_mail', -100);
    this.register_hook('rcpt', 'policy_rcpt', -100);
    this.register_hook('rcpt_ok', 'policy_admit', -100);
    this.register_hook('data', 'policy_data', -100);
    this.register_hook('data_post', 'policy_headers', -100);
    this.register_hook('queue', 'policy_queue', -100);
    this.register_hook('queue_outbound', 'policy_queue', -100);
};

// Només ofereix entrar amb contrasenya si la connexió ja és xifrada.
exports.hook_capabilities = function (next, connection) {
    if (connection.tls.enabled) {
        connection.capabilities.push('AUTH PLAIN LOGIN');
        connection.notes.allowed_auth_methods = ['PLAIN', 'LOGIN'];
    }
    next();
};

// Comprova l'usuari i la contrasenya, i apunta a la connexió qui ha entrat.
exports.check_plain_passwd = function (connection, user, password, cb) {
    if (!connection.tls.enabled || typeof password !== 'string' || password.length > 1024) return cb(false);
    connection.notes ||= {};
    delete connection.notes.client_identity;
    let db, valid = false;
    try {
        db = policy.connect();
        // L'API: la «contrasenya» és un permís d'un sol ús i només val des del mateix servidor.
        if (user === policy.GRANT_USER) {
            if (!local(connection)) return cb(false);
            connection.notes.client_identity = policy.grantIdentity(db, password);
            valid = true;
        } else {
            // Un client amb la seva contrasenya, o el compte intern, que només pot entrar des del mateix servidor.
            const internal = db.prepare('SELECT hash,active FROM smtp_internal WHERE usuari=?').get(user);
            const row = internal ? (local(connection) && internal.active ? internal : null) :
                db.prepare('SELECT hash FROM clients WHERE usuari=? AND active=1').get(user);
            if (row && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(row.hash || '')) {
                const [salt, hash] = row.hash.split(':');
                valid = crypto.timingSafeEqual(crypto.scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
                if (valid) connection.notes.client_identity = { user, channel: internal ? 'internal' : 'smtp', credential: row.hash };
            }
        }
    } catch { valid = false; }
    finally { db?.close(); }
    cb(valid);
};

// Torna a llegir la base de dades a cada pas: haver entrat no és suficient, perquè el client es pot haver suspès.
// Si 'action' falla, rebutja el correu. DENY és definitiu; DENYSOFT vol dir «torna-ho a provar més tard».
function enforce(next, connection, action) {
    let db;
    try {
        db = policy.connect();
        const txn = connection.transaction;
        const identity = connection.notes.client_identity;
        if (!connection.tls.enabled || !identity) throw new policy.PolicyError(403);
        action(db, txn, identity);
        next();
    } catch (error) {
        next(error instanceof policy.PolicyError && error.status !== 429 ? DENY : DENYSOFT,
            error instanceof policy.PolicyError && error.status === 429 ? 'Daily recipient limit reached' : 'Message policy denied or unavailable');
    } finally { db?.close(); }
}

// MAIL FROM: el remitent ha de ser l'autoritzat.
exports.policy_mail = (next, connection, params) => enforce(next, connection, (db, txn, identity) => {
    policy.validate(db, identity, params[0].address);
});
// RCPT TO: només un destinatari per correu.
exports.policy_rcpt = (next, connection) => enforce(next, connection, (db, txn, identity) => {
    if (txn.notes.client_admission || txn.rcpt_to.length > 1) throw new policy.PolicyError(403);
    policy.validate(db, identity, txn.mail_from.address);
});
// Destinatari acceptat: gasta el permís de l'API o suma un correu al límit diari.
exports.policy_admit = (next, connection, recipient) => enforce(next, connection, (db, txn, identity) => {
    if (txn.notes.client_admission || txn.rcpt_to.length !== 1) throw new policy.PolicyError(403);
    txn.notes.client_admission = policy.admit(db, identity, txn.mail_from.address, recipient.address, txn.uuid);
});

// El correu ja s'ha admès i el destinatari continua sent el mateix.
function admitted(db, txn, identity) {
    const admission = txn.notes.client_admission;
    if (!admission || txn.rcpt_to.length !== 1 || txn.rcpt_to[0].address !== admission.recipient) throw new policy.PolicyError(403);
    policy.validate(db, identity, txn.mail_from.address, admission);
}
exports.policy_data = (next, connection) => enforce(next, connection, admitted);
// El remitent que veurà la persona (From) ha de ser el mateix que l'autoritzat, i només un.
exports.policy_headers = (next, connection) => enforce(next, connection, (db, txn, identity) => {
    admitted(db, txn, identity);
    let addresses;
    try { addresses = txn.header.get_addresses('from'); } catch { throw new policy.PolicyError(403); }
    if (txn.header.get_all('from').length !== 1 || addresses.length !== 1 || addresses[0].address !== txn.mail_from.address ||
        txn.header.get_all('sender').length || txn.header.get_all('resent-from').length) throw new policy.PolicyError(403);
});
// Última comprovació abans de posar-lo a la cua.
exports.policy_queue = (next, connection) => enforce(next, connection, admitted);
