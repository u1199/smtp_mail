# Primeres proves: activació antiga del TLS. El deploy.sh actual no el fa servir.
app=/opt/proj2-lab/haraka
state=/opt/proj2-lab/impl002
old=d7c11cd4e44cdba7dec5498f148f9d4c043cd32109514190d43cd701bfaaa84f
host=correu.projecte.test
export LC_ALL=C
new=$(sha256sum deploy.sh deploy/* base-haraka/package*.json base-haraka/config/{connection.ini,host_list,log.ini,me,plugins,queue_dir,relay_acl_allow,smtp.ini,smtp_forward.ini} tls/* | sha256sum | cut -d' ' -f1)
echo "Package SHA256 $new"
[[ -f $app/.migrated ]] || fail "IMPL-001 required"
current=$(cat "$app/.release")
if [[ $mode == install ]]; then
    [[ $current == "$new" ]] || fail "Use --stage-tls first"
else
    [[ $current == "$old" && $2 == "$new" ]] || fail "Unexpected release"
fi
systemctl is-active proj2-{lab-firewall,mailpit,haraka}
cmp deploy/firewall.nft /etc/proj2-lab/firewall.nft
for unit in deploy/*.service; do cmp "$unit" "/etc/systemd/system/${unit##*/}"; done
for file in package.json package-lock.json config/{connection.ini,host_list,log.ini,me,queue_dir,relay_acl_allow,smtp.ini,smtp_forward.ini}; do
    cmp "base-haraka/$file" "$app/$file"
done
python3 -B deploy/inventory.py
python3 -B deploy/check_egress.py
if [[ $mode != install ]]; then
    cmp base-haraka/config/plugins "$app/config/plugins"
    for path in "$app"/{plugins,config/tls.ini,config/tls_key.pem,config/tls_cert.pem}; do
        [[ ! -e $path && ! -L $path ]] || fail "Existing $path"
    done
fi
put() { install -g proj2-haraka -m 0640 "$1" "$2"; }
if [[ $mode == --stage-tls ]]; then
    stage=$(mktemp -d /opt/proj2-lab/.tls.XXXXXXXX)
    install -d -m 0750 -g proj2-haraka "$stage"/{config,plugins}
    install -d -m 0700 "$stage/backup"
    cp -a "$app"/{config,.release} "$stage/backup/"
    python3 -IB tls/backup.py "$stage/backup"
    (cd "$stage/backup"; sha256sum config/* .release mailpit.db > SHA256SUMS)
    echo "Private backup $stage/backup"
    cp -a "$app/config/." "$stage/config/"
    sed -i 's/^# tls\r*$/tls\nrequire_tls/' "$stage/config/plugins"
    chgrp proj2-haraka "$stage/config/plugins"
    chmod 0640 "$stage/config/plugins"
    put tls/tls.ini "$stage/config/"
    put tls/require_tls.js "$stage/plugins/"
    put tls/check.py "$stage/"
    put tls/isolate.sh "$stage/"
    (
        cd "$stage"
        openssl req -new -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 365 \
            -subj '/CN=PROJ2 Lab CA' -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
            -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout ca.key -out ca.crt
        openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
            -subj "/CN=$host" -keyout config/tls_key.pem -out server.csr
        printf '%s\n' 'basicConstraints=critical,CA:FALSE' 'keyUsage=critical,digitalSignature' \
            'extendedKeyUsage=serverAuth' "subjectAltName=DNS:$host" > ext
        openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
            -days 90 -extfile ext -out config/tls_cert.pem
        chgrp proj2-haraka . ca.crt config/tls_*.pem
        chmod 0710 .
        chmod 0640 ca.crt config/tls_*.pem
        echo "$new" > release
        sha256sum config/* plugins/* ca.crt release > SHA256SUMS
    )
    systemd-run --quiet --wait --collect --pipe --uid=proj2-haraka --gid=proj2-haraka \
        -p AmbientCapabilities=CAP_NET_BIND_SERVICE -p CapabilityBoundingSet=CAP_NET_BIND_SERVICE -p PrivateNetwork=yes -p PrivateTmp=yes -p ProtectSystem=strict -p ProtectHome=yes \
        -p NoNewPrivileges=yes -p RuntimeMaxSec=100s /bin/bash "$stage/isolate.sh" "$stage"
    [[ ! -e $state ]] || fail "Already staged"
    mv -T "$stage" "$state"
    echo "Staged and backed up at $state. Active services unchanged."
fi
(cd "$state"; sha256sum -c SHA256SUMS; cd backup; sha256sum -c SHA256SUMS)
[[ $(cat "$state/release") == "$new" ]] || fail "Stage mismatch"
openssl verify -purpose sslserver -verify_hostname "$host" -CAfile "$state/ca.crt" "$state/config/tls_cert.pem"
openssl x509 -in "$state/config/tls_cert.pem" -noout -dates -fingerprint -sha256 -ext subjectAltName
[[ $mode != --stage-tls ]] || exit 0

rollback() {
    trap - EXIT INT TERM HUP
    systemctl stop proj2-haraka
    cp -a "$state/backup/config/plugins" "$app/config/"
    cp -a "$state/backup/.release" "$app/"
    rm -f "$app"/config/{tls.ini,tls_key.pem,tls_cert.pem} "$app/plugins/require_tls.js"
    rmdir "$app/plugins" 2>/dev/null || true
    systemctl start proj2-haraka
    python3 -IB tls/recovery.py
    echo "IMPL-001 recovered"
    exit 1
}
send=()
if [[ $mode == --apply-tls ]]; then
    diff -qr "$app/config" "$state/backup/config"
    pending=$(find /var/lib/proj2-haraka/queue -type f -print -quit)
    [[ -z $pending ]] || fail "Queue busy"
    python3 -IB tls/backup.py "$state/backup" --compare
    trap rollback EXIT
    trap 'exit 1' INT TERM HUP
    systemctl stop proj2-haraka
    install -d -m 0750 -g proj2-haraka "$app/plugins"
    put "$state/plugins/require_tls.js" "$app/plugins/"
    for file in plugins tls.ini tls_key.pem tls_cert.pem; do put "$state/config/$file" "$app/config/"; done
    systemctl start proj2-haraka
    send=(--send)
fi
for file in config/{plugins,tls.ini,tls_key.pem,tls_cert.pem} plugins/require_tls.js; do
    cmp "$state/$file" "$app/$file"
done
[[ $(stat -c '%U:%G:%a' "$app/config/tls_key.pem") == root:proj2-haraka:640 ]]
[[ $(stat -c '%U:%a' "$state/ca.key") == root:600 ]]
python3 -IB tls/check.py "$state/ca.crt" "${send[@]}"
python3 -B deploy/inventory.py
if [[ $mode == --apply-tls ]]; then
    install -m 0600 "$state/release" "$app/.release"
    trap - EXIT INT TERM HUP
fi
echo "Verified $new"
exit 0
