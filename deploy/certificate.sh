#!/bin/bash
# openssl x509 -checkhost returns 0 even on a hostname mismatch: inspect its result.
cert_covers() {
    openssl x509 -in "$1" -noout -checkhost "$2" 2>/dev/null | grep -Fq 'does match certificate' &&
        openssl x509 -in "$1" -noout -checkend "${3:-604800}" >/dev/null 2>&1
}
