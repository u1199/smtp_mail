#!/bin/bash
# Primeres proves: executa una prova de TLS aïllada de la xarxa.
set -euo pipefail
umask 077
cd /tmp
mkdir config plugins
cp "$1"/config/* config/
cp "$1"/plugins/* plugins/
echo /tmp/queue > config/queue_dir
echo "Isolated network: $(ls /sys/class/net)"
[[ $(ls /sys/class/net) == lo ]]
/usr/local/bin/mailpit --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025 --disable-version-check >mp.log 2>&1 &
node /opt/proj2-lab/haraka/node_modules/Haraka/bin/haraka -c /tmp >smtp.log 2>&1 &
python3 -IB "$1/check.py" "$1/ca.crt" --send || { tail -30 smtp.log; exit 1; }
