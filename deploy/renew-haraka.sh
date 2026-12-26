#!/bin/sh
set -eu
app=/opt/proj2-lab/haraka
lineage=/etc/letsencrypt/live/correu.laremesa.es
[ "${RENEWED_LINEAGE:-}" = "$lineage" ] || exit 0
# A web certificate renewal must never restart SMTP.
if ! cmp -s "$lineage/fullchain.pem" "$app/config/tls_cert.pem" || ! cmp -s "$lineage/privkey.pem" "$app/config/tls_key.pem"; then
    install -o root -g proj2-haraka -m 0640 "$lineage/fullchain.pem" "$app/config/tls_cert.pem"
    install -o root -g proj2-haraka -m 0640 "$lineage/privkey.pem" "$app/config/tls_key.pem"
    systemctl restart proj2-haraka
fi
