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
    const db = new DatabaseSync('/var/lib/proj2-haraka/clients.db')
    const fila = db.prepare('SELECT hash FROM clients WHERE usuari = ?').get(usuari)
    db.close()
    if (!fila) return cb(false)
    const [sal, hash] = fila.hash.split(':')
    cb(crypto.scryptSync(contrasenya, sal, 64).toString('hex') === hash)
}
