#!/usr/bin/env bash
set -Eeuo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077
if [[ $# == 2 && $1 == --validate-copy ]]; then
    [[ $EUID != 0 ]] || fail "Executa la prova amb un compte sense privilegis."
    exec python3 deploy/validate_copy.py "$2"
fi
mode=${1:-install}
case "$mode:$#" in
    install:0|--stage-tls:2|--apply-tls:2) ;;
    *) fail "Use deploy.sh [--stage-tls SHA256 | --apply-tls SHA256 | --validate-copy snapshot]" ;;
esac
[[ $EUID == 0 ]] || fail "Executa amb sudo en una mÃ quina de laboratori compatible."
if [[ -e .env || -L .env ]]; then
    [[ -f .env && ! -L .env && $(stat -c '%a' .env) == 600 ]] ||
        fail ".env ha de ser un fitxer regular amb mode 0600. El desplegament no el llegeix."
fi
for tool in systemctl systemd-analyze ss flock runuser useradd getent curl nft stat; do
    command -v "$tool" >/dev/null || fail "DependÃ¨ncia absent: $tool"
done
[[ -x /usr/bin/node && -x /usr/bin/npm && -x /usr/local/bin/mailpit ]] ||
    fail "Cal Node/npm a /usr/bin i Mailpit a /usr/local/bin."
exec 9>>/run/lock/proj2-lab-deploy.lock
flock -n 9 || fail "Ja hi ha un altre desplegament en curs."
[[ $(node --version) == v22.24.0 ]] || fail "Cal Node.js 22.24.0."
[[ $(npm --version) == 10.9.9 ]] || fail "Cal npm 10.9.9."
mailpit_version=$(/usr/local/bin/mailpit version)
[[ $mailpit_version =~ (^|[^0-9])1\.34\.1([^0-9.]|$) ]] || fail "Cal Mailpit 1.34.1."

source tls/update.sh
