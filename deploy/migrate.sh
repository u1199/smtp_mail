# Sourced by deploy.sh only after an explicit --migrate.
rollback_demo() {
    trap - EXIT
    set +e
    echo "Restoring demo" >&2
    systemctl disable --now "${services[@]}"
    systemctl stop proj2-lab-firewall.service
    rm -f -- "$app/.migrated"
    if ! kill -0 "$old_pid" 2>/dev/null; then
        systemd-run --unit=proj2-recovery --collect --uid="$SUDO_USER" \
            /usr/local/bin/mailpit --database "$backup/recovery.db" --disable-version-check --max 0 \
            --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025
    fi
    systemctl enable --now haraka.service
    exit 1
}

migrate_demo() {
    [[ -n ${SUDO_USER:-} && $SUDO_USER != root ]] || fail "Cal sudo des del compte de la demo."
    home=$(getent passwd "$SUDO_USER" | cut -d: -f6)
    backup="$home/impl001-backup"
    state=/var/lib/proj2-mailpit
    [[ ! -e $state && ! -L $state && ! -e $backup/recovery.db ]] || fail "Estat preexistent."
    (cd "$backup/rollback" && sha256sum -c SHA256SUMS)
    old_pid=$(pgrep -u "$SUDO_USER" -x mailpit)
    [[ $old_pid =~ ^[0-9]+$ && $(readlink "/proc/$old_pid/exe") == /usr/local/bin/mailpit ]]
    cmp "/proc/$old_pid/cmdline" "$backup/rollback/mailpit.argv"
    db=$(readlink -f "/proc/$old_pid/fd/4")
    [[ $db == /tmp/mailpit-*.db && -f $db ]]
    [[ -d $home/correu_smtp/base-haraka/queue ]]
    for unit in "${units[@]}"; do
        if systemctl is-active --quiet "$unit"; then fail "Unitat nova ja activa."; fi
    done
    if nft list table inet proj2_smtp_lab >/dev/null 2>&1; then fail "Taula preexistent."; fi
    nft --check -f "$policy"
    install -d -m 0700 -o proj2-mailpit -g proj2-mailpit "$state"
    install -m 0600 -o proj2-mailpit -g proj2-mailpit "$backup/demo.db" "$state/mailpit.db"
    runuser -u "$SUDO_USER" -- cp --no-clobber "$backup/demo.db" "$backup/recovery.db"
    trap rollback_demo EXIT
    systemctl stop haraka.service
    queue_files=$(find "$home/correu_smtp/base-haraka/queue" -type f -print -quit)
    [[ -z $queue_files ]] || fail "Cua pendent."
    # Freeze writes before the last comparison. Resume on every error.
    trap 'kill -CONT "$old_pid" 2>/dev/null || true; rollback_demo' EXIT
    kill -STOP "$old_pid"
    runuser -u "$SUDO_USER" -- python3 - "$db" "$backup/demo.db" <<'PY'
import sqlite3, sys
from pathlib import Path
live, saved = [sqlite3.connect(Path(p).as_uri() + "?mode=ro", uri=True, timeout=2)
               for p in sys.argv[1:]]
for name in ("mailbox", "mailbox_data"):
    query = "select * from " + name
    if live.execute(query).fetchall() != saved.execute(query).fetchall():
        raise SystemExit("Mailbox changed")
PY
    kill -TERM "$old_pid"
    kill -CONT "$old_pid"
    trap rollback_demo EXIT
    for attempt in {1..50}; do
        if ! kill -0 "$old_pid" 2>/dev/null; then return 0; fi
        sleep .2
    done
    fail "Mailpit no ha sortit."
}
