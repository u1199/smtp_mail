#!/bin/bash
# Aquest script fa un deploy de la configuracio actual del server 

cd "$(dirname "$0")"
source .env
DIR=$PWD/base-haraka

# Node i Haraka
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g Haraka

# Configuració
cd $DIR
npm install
echo "correu.$DOMINI" > config/me
echo "$DOMINI" > config/host_list
sed -i '/^;*listen=/c listen=[::0]:587' config/smtp.ini

# Servei
sudo tee /etc/systemd/system/haraka.service > /dev/null <<EOF
[Unit]
Description=Haraka
After=network.target

[Service]
ExecStart=$(which haraka) -c $DIR
Restart=always

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now haraka
systemctl status haraka --no-pager
