'use strict';
const crypto = require('node:crypto');
const policy = require('./client_policy');
const local = connection => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(connection.remote.ip);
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
exports.hook_capabilities = function (next, connection) {
    if (connection.tls.enabled) {
        connection.capabilities.push('AUTH PLAIN LOGIN');
        connection.notes.allowed_auth_methods = ['PLAIN', 'LOGIN'];
    }
    next();
};
exports.check_plain_passwd = function (connection, user, password, cb) {
    if (!connection.tls.enabled || typeof password !== 'string' || password.length > 1024) return cb(false);
    connection.notes ||= {};
    delete connection.notes.client_identity;
    let db, valid = false;
    try {
        db = policy.connect();
        if (user === policy.GRANT_USER) {
            if (!local(connection)) return cb(false);
            connection.notes.client_identity = policy.grantIdentity(db, password);
            valid = true;
        } else {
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
// Every hook reads current state. AUTH success alone never authorizes a message.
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
exports.policy_mail = (next, connection, params) => enforce(next, connection, (db, txn, identity) => {
    policy.validate(db, identity, params[0].address);
});
exports.policy_rcpt = (next, connection) => enforce(next, connection, (db, txn, identity) => {
    if (txn.notes.client_admission || txn.rcpt_to.length > 1) throw new policy.PolicyError(403);
    policy.validate(db, identity, txn.mail_from.address);
});
exports.policy_admit = (next, connection, recipient) => enforce(next, connection, (db, txn, identity) => {
    if (txn.notes.client_admission || txn.rcpt_to.length !== 1) throw new policy.PolicyError(403);
    txn.notes.client_admission = policy.admit(db, identity, txn.mail_from.address, recipient.address, txn.uuid);
});
function admitted(db, txn, identity) {
    const admission = txn.notes.client_admission;
    if (!admission || txn.rcpt_to.length !== 1 || txn.rcpt_to[0].address !== admission.recipient) throw new policy.PolicyError(403);
    policy.validate(db, identity, txn.mail_from.address, admission);
}
exports.policy_data = (next, connection) => enforce(next, connection, admitted);
exports.policy_headers = (next, connection) => enforce(next, connection, (db, txn, identity) => {
    admitted(db, txn, identity);
    let addresses;
    try { addresses = txn.header.get_addresses('from'); } catch { throw new policy.PolicyError(403); }
    if (txn.header.get_all('from').length !== 1 || addresses.length !== 1 || addresses[0].address !== txn.mail_from.address ||
        txn.header.get_all('sender').length || txn.header.get_all('resent-from').length) throw new policy.PolicyError(403);
});
exports.policy_queue = (next, connection) => enforce(next, connection, admitted);
