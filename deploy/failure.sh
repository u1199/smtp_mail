#!/bin/bash
# Què es fa quan falla el desplegament. Carregar aquest fitxer no canvia res.

# Tanca els serveis, marca el desplegament com a incomplet i diu on és la còpia de seguretat.
deployment_failed() {
    local code=$1
    trap - ERR INT TERM
    set +e
    if [[ "${admission_managed:-0}" == 1 ]]; then
        admission_fail_closed || echo 'CRITICAL: verify both admission services are stopped; persistent gate retained.' >&2
    fi
    # Torna a posar el bloqueig encara que hagi fallat l'última comprovació.
    if [[ "$mutations_started" == 1 ]]; then printf '%s\n' "$backup" > "$state_dir/incomplete"; fi
    if [[ -f "$backup/manifest.json" ]]; then "$python" "$snapshot_tool" mark "$backup" "$phase" failed; fi
    echo "Deployment stopped in phase: $phase. Private backup: $backup." >&2
    echo "Inspect: python3 deploy/snapshot.py plan '$backup'. Do not overwrite live DB or re-run blindly." >&2
    exit "$code"
}
# Apunta en quina fase va el desplegament.
checkpoint() {
    phase=$1
    "$python" "$snapshot_tool" mark "$backup" "$phase" running
}
