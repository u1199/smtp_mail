#!/bin/sh
# Certbot l'executa quan renova un certificat. Si és el del correu, el copia a Haraka i el reinicia.
set -eu
app=/opt/proj2-lab/haraka
lineage=/etc/letsencrypt/live/correu.laremesa.es
[ "${RENEWED_LINEAGE:-}" = "$lineage" ] || exit 0
# Només reinicia si el certificat ha canviat de debò.
if ! cmp -s "$lineage/fullchain.pem" "$app/config/tls_cert.pem" || ! cmp -s "$lineage/privkey.pem" "$app/config/tls_key.pem"; then
    install -o root -g proj2-haraka -m 0640 "$lineage/fullchain.pem" "$app/config/tls_cert.pem"
    install -o root -g proj2-haraka -m 0640 "$lineage/privkey.pem" "$app/config/tls_key.pem"
    systemctl restart proj2-haraka
fi
