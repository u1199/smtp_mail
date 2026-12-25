#!/bin/bash
# Desplegament complet de PROJ2 (Haraka + STARTTLS + AUTH + DKIM + Mailpit).
# Executar: sudo bash deploy.sh
# Si l'script es troba sol, clona primer el repositori.
set -e
APP=/opt/proj2-lab/haraka
CA=/opt/proj2-lab/ca
DOMINI=laremesa.es
HOST=correu.$DOMINI

# 0. Codi del projecte
cd "$(dirname "$0")"
if [ ! -d base-haraka ]; then
  apt-get update && apt-get install -y git
  [ -d correu_smtp ] || git clone https://github.com/u1199/smtp_mail.git correu_smtp
  cd correu_smtp
fi

# 1. Paquets: Node 22, nftables, openssl, swaks i Mailpit 1.34.1
apt-get update
apt-get install -y curl nftables openssl swaks
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
curl -fsSL https://github.com/axllent/mailpit/releases/download/v1.34.1/mailpit-linux-$(dpkg --print-architecture).tar.gz \
  | tar -xz -C /usr/local/bin mailpit

# 2. Comptes de servei
id proj2-haraka  >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin proj2-haraka
id proj2-mailpit >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin proj2-mailpit

# 3. Haraka 3.4.4 amb la configuració i els plugins del repositori
mkdir -p $APP/plugins
cp -r base-haraka/package.json base-haraka/package-lock.json base-haraka/config $APP/
cp tls/tls.ini $APP/config/
cp tls/require_tls.js $APP/plugins/
cp base-haraka/plugins/* $APP/plugins/
(cd $APP && npm ci --omit=dev)

# 4. TLS: CA pròpia del laboratori i certificat ECDSA (només la primera vegada)
if [ ! -f $APP/config/tls_cert.pem ]; then
  mkdir -p $CA
  (
    cd $CA
    openssl req -new -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 365 \
      -subj '/CN=PROJ2 Lab CA' -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
      -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout ca.key -out ca.crt
    openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
      -subj "/CN=$HOST" -keyout $APP/config/tls_key.pem -out server.csr
    printf '%s\n' 'basicConstraints=critical,CA:FALSE' 'keyUsage=critical,digitalSignature' \
      'extendedKeyUsage=serverAuth' "subjectAltName=DNS:$HOST" > ext
    openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
      -days 90 -extfile ext -out $APP/config/tls_cert.pem
  )
fi

# 5. DKIM: claus de signatura del domini (només la primera vegada)
if [ ! -f $APP/config/dkim/$DOMINI/private ]; then
  mkdir -p $APP/config/dkim
  (cd $APP/config/dkim && sh $APP/node_modules/haraka-plugin-dkim/config/dkim_key_gen.sh $DOMINI)
fi

# 6. Permisos: Haraka (grup proj2-haraka) pot llegir, la resta no
chown -R root:proj2-haraka $APP
chmod -R o-rwx $APP
chmod 600 $CA/ca.key
chmod 640 $APP/config/tls_key.pem $APP/config/dkim/$DOMINI/private

# 7. Tallafoc i serveis systemd
mkdir -p /etc/proj2-lab
cp deploy/firewall.nft /etc/proj2-lab/
cp deploy/proj2-lab-firewall.service deploy/proj2-mailpit.service deploy/proj2-haraka.service /etc/systemd/system/
systemctl disable --now haraka 2>/dev/null || true
systemctl daemon-reload
systemctl enable proj2-mailpit proj2-haraka
systemctl restart proj2-lab-firewall proj2-mailpit proj2-haraka

# 8. Comprovació
sleep 3
systemctl status proj2-lab-firewall proj2-mailpit proj2-haraka --no-pager
ss -ltn '( sport = :587 or sport = :1025 or sport = :8025 )'
echo "CA per als clients de prova: $CA/ca.crt"
echo "Registre DKIM per al DNS:"
grep _domainkey $APP/config/dkim/$DOMINI/dns
