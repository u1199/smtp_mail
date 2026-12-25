// Dona d'alta un client (o li canvia la contrasenya si ja existeix).
// Ús: node alta_client.js usuari contrasenya

const crypto = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')

const usuari = process.argv[2]
const contrasenya = process.argv[3]

if (!usuari || !contrasenya) {
    console.log('Ús: node alta_client.js usuari contrasenya')
    process.exit(1)
}

// Obrim la base de dades (si no existeix, es crea)
const db = new DatabaseSync('/var/lib/proj2-haraka/clients.db')
db.exec('CREATE TABLE IF NOT EXISTS clients (usuari TEXT PRIMARY KEY, hash TEXT)')

// No guardem la contrasenya, sinó el seu hash amb una sal aleatòria
const sal = crypto.randomBytes(16).toString('hex')
const hash = crypto.scryptSync(contrasenya, sal, 64).toString('hex')

// Desem el client (si ja existia, se substitueix)
db.prepare('INSERT OR REPLACE INTO clients VALUES (?, ?)').run(usuari, sal + ':' + hash)
db.close()

console.log('Client desat:', usuari)
