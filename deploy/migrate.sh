# Primeres proves: migració antiga. El deploy.sh actual no el fa servir.
check_demo() {
    (cd "$backup/rollback" && sha256sum -c SHA256SUMS)
    local pending
    pending=$(find "$home/correu_smtp/base-haraka/queue" -type f -print -quit)
    [[ -z $pending ]] || fail "Pending Haraka queue."
    echo "Original queue empty"
    runuser -u "$SUDO_USER" -- python3 -B deploy/check_snapshot.py "$backup/demo.db" "$db"
}

recover_step() {
    local rc
    if "$@"; then return 0; else rc=$?; fi
    printf 'RECOVERY ERROR: %s exited %d\n' "$1" "$rc" >&2
    failed=1
}

rollback_demo() {
    trap - EXIT INT TERM HUP
    set +e
    local failed=0 path
    echo "Restoring demo" >&2
    if [[ $frozen == yes ]] && kill -0 "$old_pid" 2>/dev/null; then
        recover_step kill -CONT "$old_pid"
    fi
    if [[ $owned_table == yes ]]; then
        recover_step systemctl disable --now "${services[@]}"
        recover_step systemctl stop proj2-lab-firewall.service
        recover_step nft delete table inet proj2_smtp_lab
        recover_step rm -f -- "$app/.migrated" /run/proj2-lab-restart.json
    fi
    if ! kill -0 "$old_pid" 2>/dev/null; then
        recover_step systemd-run --unit=proj2-recovery --collect --uid="$SUDO_USER" \
            /usr/local/bin/mailpit --database "$recovery" --disable-version-check --max 0 \
            --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025
    fi
    recover_step systemctl enable --now haraka.service
    recover_step python3 -B deploy/check_delivery.py "$backup/demo.db" --recovery
    for path in "$state" /var/lib/proj2-haraka; do
        if [[ -d $path ]]; then
            if systemctl is-active --quiet "${path##*/}.service"; then
                echo "RECOVERY ERROR: state still active" >&2
                failed=1
            else
                recover_step mv -T -- "$path" "$archive/${path##*/}"
            fi
        fi
    done
    if (( failed )); then echo "RECOVERY INCOMPLETE" >&2; exit 2; fi
    echo "Demo recovered and verified. Migration failed." >&2
    exit 1
}

migrate_demo() {
    [[ -n ${SUDO_USER:-} && $SUDO_USER != root ]] || fail "Run sudo from demo owner."
    home=$(getent passwd "$SUDO_USER" | cut -d: -f6)
    backup="$home/impl001-backup"
    state=/var/lib/proj2-mailpit
    for path in "$state" /var/lib/proj2-haraka /run/proj2-lab-restart.json; do
        [[ ! -e $path && ! -L $path ]] || fail "Unexpected previous state: $path"
    done
    old_pid=$(pgrep -u "$SUDO_USER" -x mailpit)
    [[ $old_pid =~ ^[0-9]+$ && $(readlink "/proc/$old_pid/exe") == /usr/local/bin/mailpit ]]
    if [[ $(systemctl show proj2-recovery -p MainPID --value) == "$old_pid" ]]; then
        db=$(find "/proc/$old_pid/fd" -lname "$backup/recovery-*.db" -printf '%l\n' | sort -u)
        [[ $db == "$backup"/recovery-*.db && -f $db ]]
    else
        cmp "/proc/$old_pid/cmdline" "$backup/rollback/mailpit.argv"
        db=$(readlink -f "/proc/$old_pid/fd/4")
        [[ $db == /tmp/mailpit-*.db && -f $db ]]
    fi
    for unit in "${units[@]}"; do
        if systemctl is-active --quiet "$unit"; then fail "New service already active."; fi
    done
    if nft list table inet proj2_smtp_lab >/dev/null 2>&1; then fail "Table exists."; fi
    nft --check -f "$policy"
    python3 -B deploy/check_delivery.py "$backup/demo.db" --recovery
    check_demo
    archive=$(mktemp -d /var/lib/proj2-rollback.XXXXXXXX)
    recovery=$(runuser -u "$SUDO_USER" -- mktemp "$backup/recovery-XXXXXXXX.db")
    runuser -u "$SUDO_USER" -- cp -- "$backup/demo.db" "$recovery"
    frozen=no
    owned_table=no
    trap rollback_demo EXIT
    trap 'exit 1' INT TERM HUP
    install -d -m 0700 -o proj2-mailpit -g proj2-mailpit "$state"
    install -m 0600 -o proj2-mailpit -g proj2-mailpit "$backup/demo.db" "$state/mailpit.db"
    cmp "$backup/demo.db" "$state/mailpit.db"
    cmp "$backup/demo.db" "$recovery"
    check_demo
    systemctl stop haraka.service
    frozen=yes
    kill -STOP "$old_pid"
    check_demo
    kill -TERM "$old_pid"
    kill -CONT "$old_pid"
    frozen=no
    for attempt in {1..50}; do
        if ! kill -0 "$old_pid" 2>/dev/null; then
            nft create table inet proj2_smtp_lab
            owned_table=yes
            return 0
        fi
        sleep .2
    done
    fail "Mailpit did not exit."
}
