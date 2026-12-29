#!/usr/bin/env bash
# Prova una còpia de seguretat sense xarxa. L'ha d'executar el propietari de la còpia.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
[[ $EUID != 0 && $# == 1 ]] || exit 2
snapshot=$(realpath -e -- "$1")
[[ -O "$snapshot" && -f "$snapshot" ]] || exit 2
before=$(sha256sum -- "$snapshot")
sudo systemd-run --quiet --wait --collect --pipe --uid="$(id -u)" --gid="$(id -g)" \
    --working-directory="$PWD" -p PrivateNetwork=yes -p PrivateTmp=yes \
    -p ProtectSystem=strict -p ProtectHome=read-only -p NoNewPrivileges=yes \
    -p 'CapabilityBoundingSet=' -p RuntimeMaxSec=90s -p UMask=0077 \
    /bin/bash "$PWD/deploy.sh" --validate-copy "$snapshot"
[[ $(sha256sum -- "$snapshot") == "$before" ]]
echo 'Backup SHA256 unchanged'
