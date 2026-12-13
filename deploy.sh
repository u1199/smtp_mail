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
    install:0|--prepare:1|--migrate:1|--refresh-prepared:2) ;;
    *) fail "Ús: deploy.sh [--prepare | --refresh-prepared SHA256 | --migrate | --validate-copy còpia.db]" ;;
esac
[[ $EUID == 0 ]] || fail "Executa amb sudo en una màquina de laboratori compatible."
if [[ -e .env || -L .env ]]; then
    [[ -f .env && ! -L .env && $(stat -c '%a' .env) == 600 ]] ||
        fail ".env ha de ser un fitxer regular amb mode 0600. El desplegament no el llegeix."
fi
for tool in systemctl systemd-analyze ss flock runuser useradd getent curl nft stat; do
    command -v "$tool" >/dev/null || fail "Dependència absent: $tool"
done
[[ -x /usr/bin/node && -x /usr/bin/npm && -x /usr/local/bin/mailpit ]] ||
    fail "Cal Node/npm a /usr/bin i Mailpit a /usr/local/bin."
exec 9>>/run/lock/proj2-lab-deploy.lock
flock -n 9 || fail "Ja hi ha un altre desplegament en curs."
[[ $(node --version) == v22.24.0 ]] || fail "Cal Node.js 22.24.0."
[[ $(npm --version) == 10.9.9 ]] || fail "Cal npm 10.9.9."
mailpit_version=$(/usr/local/bin/mailpit version)
[[ $mailpit_version =~ (^|[^0-9])1\.34\.1([^0-9.]|$) ]] || fail "Cal Mailpit 1.34.1."

for unit in haraka.service mailpit.service; do
    if [[ $unit == haraka.service ]]; then
        if [[ $mode != install ]]; then
            systemctl is-active --quiet haraka.service || fail "La demo no està activa."
            continue
        elif [[ -f /opt/proj2-lab/haraka/.migrated ]] &&
             ! systemctl is-active --quiet haraka.service && ! systemctl is-enabled --quiet haraka.service; then
            continue
        fi
    fi
    [[ $(systemctl show "$unit" -p LoadState --value) == not-found ]] ||
        fail "Unitat preexistent: $unit. Cal avaluar la migració per separat."
done

app=/opt/proj2-lab/haraka
policy=/etc/proj2-lab/firewall.nft
units=(proj2-lab-firewall.service proj2-mailpit.service proj2-haraka.service)
services=(proj2-mailpit.service proj2-haraka.service)
configs=(connection.ini host_list log.ini me plugins queue_dir relay_acl_allow smtp.ini smtp_forward.ini)
sources=(deploy.sh deploy/* base-haraka/package{,-lock}.json)
for config in "${configs[@]}"; do sources+=("base-haraka/config/$config"); done
fingerprint=$(sha256sum "${sources[@]}" | sha256sum | cut -d ' ' -f1)
if [[ $mode == --refresh-prepared ]]; then
    [[ -f $app/.release && ! -e $app/.migrated && $fingerprint == "$2" ]] ||
        fail "La revisió nova no coincideix o la migració ja s’ha aplicat."
    [[ $(cat "$app/.release") == 24183960214c2e88163546331dd681f0c982691180724bda98d0abee54859dee ]] ||
        fail "Cal la preparació original d’de233a1."
    for unit in "${units[@]}"; do
        [[ $(systemctl show "$unit" -p ActiveState --value) == inactive ]] || fail "$unit en ús"
    done
fi

if [[ -f $app/.release ]]; then
    [[ $mode == --refresh-prepared || $(cat "$app/.release") == "$fingerprint" ]] ||
        fail "Revisió diferent instal·lada. Cal preparar l’actualització per blocs."
    for manifest in package.json package-lock.json; do
        cmp "base-haraka/$manifest" "$app/$manifest"
    done
    cmp -s deploy/firewall.nft "$policy" || fail "La política instal·lada ha canviat."
    for unit in "${units[@]}"; do
        cmp -s "deploy/$unit" "/etc/systemd/system/$unit" || fail "La unitat $unit ha canviat."
    done
    for config in "${configs[@]}"; do
        cmp -s "base-haraka/config/$config" "$app/config/$config" ||
            fail "La configuració $config ha canviat."
    done
else
    [[ $mode != --migrate ]] || fail "Cal executar --prepare abans del tall."
    listeners=$(ss -H -ltn '( sport = :587 or sport = :1025 or sport = :8025 )')
    [[ -z $listeners || $mode == --prepare ]] || fail "Port del laboratori ocupat. Es preserva el procés existent."
    for path in /opt/proj2-lab /etc/proj2-lab /var/lib/proj2-{haraka,mailpit}; do
        [[ ! -e $path && ! -L $path ]] || fail "Destinació preexistent: $path"
    done
    for unit in "${units[@]}"; do
        [[ ! -e /etc/systemd/system/$unit && ! -L /etc/systemd/system/$unit ]] ||
            fail "Fitxer d’unitat preexistent: $unit"
        [[ $(systemctl show "$unit" -p LoadState --value) == not-found ]] ||
            fail "Unitat del laboratori preexistent: $unit"
    done
    if nft list table inet proj2_smtp_lab >/dev/null 2>&1; then
        fail "Ja existeix la taula nftables del laboratori."
    fi

    for account in proj2-build proj2-haraka proj2-mailpit; do
        if getent passwd "$account" >/dev/null || getent group "$account" >/dev/null; then
            fail "Compte o grup preexistent: $account."
        fi
    done
    for account in proj2-build proj2-haraka proj2-mailpit; do
        useradd --system --user-group --no-create-home --shell /usr/sbin/nologin "$account"
    done

    # Només fitxers coneguts. .env, claus, cues i dades del checkout queden fora.
    mkdir -m 0755 /opt/proj2-lab
    stage=$(mktemp -d /opt/proj2-lab/.build.XXXXXXXX)
    install -d "$stage/config"
    install -m 0600 base-haraka/package{,-lock}.json "$stage/"
    for config in "${configs[@]}"; do
        install -m 0600 "base-haraka/config/$config" "$stage/config/"
    done
    chown -R proj2-build:proj2-build "$stage"
    runuser -u proj2-build -- env -i PATH="$PATH" HOME="$stage" \
        npm --prefix "$stage" ci --ignore-scripts --no-audit --no-fund --cache "$stage/.npm"
    chown -Rh root:proj2-haraka "$stage"
    node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("hex"))' > "$stage/config/internalcmd_key"
    chgrp proj2-haraka "$stage/config/internalcmd_key"
    chmod -R u=rwX,g=rX,o= "$stage"
    chmod 0700 "$stage/.npm"
    mv -T -- "$stage" "$app"
    mkdir -m 0700 /etc/proj2-lab
    install -m 0600 deploy/firewall.nft "$policy"
    for unit in "${units[@]}"; do
        install -m 0644 "deploy/$unit" "/etc/systemd/system/$unit"
    done
    systemd-analyze verify "${units[@]/#//etc/systemd/system/}"
    nft --check -f "$policy"
    printf '%s\n' "$fingerprint" > "$app/.release"
fi

if [[ $mode == --prepare || $mode == --refresh-prepared ]]; then
    nft --check -f "$policy"
    systemd-analyze verify "${units[@]/#//etc/systemd/system/}"
    if [[ $mode == --refresh-prepared ]]; then
        cp -n "$app/.release" "$app/.release.de233a1"
        cmp "$app/.release" "$app/.release.de233a1"
        marker=$(mktemp "$app/.release.XXXXXXXX")
        printf '%s\n' "$fingerprint" > "$marker"
        mv -T "$marker" "$app/.release"
        echo "Revisió verificada: $fingerprint"
    fi
    echo "Preparació completada sense tall"
    exit 0
fi
systemctl daemon-reload
if [[ $mode == --migrate ]]; then
    source deploy/migrate.sh
    migrate_demo
fi
if [[ $mode != --migrate ]]; then nft -f "$policy"; fi
systemctl start proj2-lab-firewall.service
if [[ $mode == --migrate ]]; then
    python3 -B deploy/check_egress.py
fi
# Si s'estava instal·lant un servei nou, atura'l si falla la comprovació.
if [[ $mode != --migrate ]] && { ! systemctl is-active --quiet proj2-mailpit.service || ! systemctl is-active --quiet proj2-haraka.service; }; then
    trap 'systemctl stop "${services[@]}" || true' ERR
fi
systemctl start proj2-mailpit.service
for attempt in {1..20}; do
    if curl --noproxy '*' -fsS --max-time 1 http://127.0.0.1:8025/ >/dev/null; then
        break
    fi
    sleep 1
done
curl --noproxy '*' -fsS --max-time 1 http://127.0.0.1:8025/ >/dev/null
systemctl start proj2-haraka.service
# Comprova la salutació SMTP sense enviar un missatge.
python3 -I - <<'PY'
import smtplib
import time

deadline = time.monotonic() + 25
while True:
    try:
        with smtplib.SMTP("127.0.0.1", 587, timeout=3) as client:
            if client.noop()[0] != 250:
                raise SystemExit("Haraka NOOP failed")
        print("Haraka ready: 220, NOOP 250")
        break
    except (OSError, smtplib.SMTPServerDisconnected):
        if time.monotonic() >= deadline:
            raise
        time.sleep(.5)
PY
if [[ $mode == --migrate ]]; then
    python3 -B deploy/check_delivery.py "$backup/demo.db"
    systemctl restart proj2-mailpit.service
    systemctl start proj2-haraka.service
    python3 -B deploy/check_delivery.py "$backup/demo.db" --restart
    systemctl disable haraka.service
    touch "$app/.migrated"
fi
systemctl enable "${services[@]}"
systemctl is-active "${units[@]}"
trap - EXIT INT TERM HUP
if [[ $mode == --migrate ]]; then rmdir "$archive"; fi
