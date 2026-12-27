#!/bin/bash
# Functions only: sourcing this file never changes the host.
deployment_failed() {
    local code=$1
    trap - ERR INT TERM
    set +e
    if [[ "${admission_managed:-0}" == 1 ]]; then
        admission_fail_closed || echo 'CRITICAL: verify both admission services are stopped; persistent gate retained.' >&2
    fi
    # Even a failed final --check must re-establish the guard after marker removal.
    if [[ "$mutations_started" == 1 ]]; then printf '%s\n' "$backup" > "$state_dir/incomplete"; fi
    if [[ -f "$backup/manifest.json" ]]; then "$python" "$snapshot_tool" mark "$backup" "$phase" failed; fi
    echo "Deployment stopped in phase: $phase. Private backup: $backup." >&2
    echo "Inspect: python3 deploy/snapshot.py plan '$backup'. Do not overwrite live DB or re-run blindly." >&2
    exit "$code"
}
checkpoint() {
    phase=$1
    "$python" "$snapshot_tool" mark "$backup" "$phase" running
}
