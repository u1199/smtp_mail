// AUTH: usuaris a SQLite amb la contrasenya amb hash (scrypt)
const crypto = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')

exports.register = function () {
    this.inherits('auth/auth_base')
}

// Només ofereix AUTH si la connexió ja va xifrada
exports.hook_capabilities = function (next, connection) {
    if (connection.tls.enabled) {
        connection.capabilities.push('AUTH PLAIN LOGIN')
        connection.notes.allowed_auth_methods = ['PLAIN', 'LOGIN']
    }
    next()
}

exports.check_plain_passwd = function (connection, usuari, contrasenya, cb) {
    if (!connection.tls.enabled || typeof contrasenya !== 'string' || contrasenya.length > 1024) return cb(false)
    let db
    let valid = false
    try {
        db = new DatabaseSync(process.env.DB_PATH || '/var/lib/proj2-haraka/clients.db', { readOnly: true })
        db.exec('PRAGMA busy_timeout=5000')
        const internal = db.prepare('SELECT hash,active FROM smtp_internal WHERE usuari=?').get(usuari)
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(connection.remote.ip)
        const fila = internal ? (local && internal.active ? internal : null) : db.prepare('SELECT hash FROM clients WHERE usuari=? AND active=1').get(usuari)
        if (fila && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(fila.hash || '')) {
            const [sal, hash] = fila.hash.split(':')
            valid = crypto.timingSafeEqual(crypto.scryptSync(contrasenya, sal, 64), Buffer.from(hash, 'hex'))
        }
    } catch { valid = false }
    finally { db?.close() }
    cb(valid)
}
