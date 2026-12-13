'use strict'

exports.hook_mail = function (next, connection) {
    if (connection.tls.enabled) return next()
    return next(DENY, '5.7.0 Must issue STARTTLS first')
}
