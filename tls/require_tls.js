// Plugin de Haraka: rebutja el correu si la connexió no és xifrada.
'use strict'

exports.hook_mail = function (next, connection) {
    if (connection.tls.enabled) return next()
    return next(DENY, '5.7.0 Must issue STARTTLS first')
}
