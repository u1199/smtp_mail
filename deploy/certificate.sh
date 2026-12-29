#!/bin/bash
# cert_covers FITXER DOMINI [SEGONS]: cert si el certificat és per a aquest domini i no caduca aviat (7 dies).
# openssl no dona error si el domini no coincideix: per això es mira el text que escriu.
cert_covers() {
    openssl x509 -in "$1" -noout -checkhost "$2" 2>/dev/null | grep -Fq 'does match certificate' &&
        openssl x509 -in "$1" -noout -checkend "${3:-604800}" >/dev/null 2>&1
}
