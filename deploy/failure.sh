#!/bin/bash
# Apunta els passos del desplegament i què es fa quan un falla. Carregar aquest fitxer no canvia res.

pas=     # el pas que s'està fent
passos=() # els que ja s'han acabat, amb OK o AVÍS davant

# checkpoint FASE TEXT: dona per bo el pas anterior i en comença un altre.
checkpoint() {
    phase=$1
    if [[ -n "$pas" ]]; then passos+=("OK     $pas"); fi
    pas=$2
    echo "== $pas"
    "$python" "$snapshot_tool" mark "$backup" "$phase" running
}
# El pas no ha anat bé del tot, però es pot continuar.
avis() {
    passos+=("AVÍS   $1")
    pas=
}
# resum OK|ERROR: tots els passos, i com ha acabat l'últim.
resum() {
    if [[ -n "$pas" ]]; then passos+=("$(printf '%-6s' "$1") $pas"); fi
    echo
    echo 'Resum del desplegament:'
    if [[ ${#passos[@]} -gt 0 ]]; then printf '  %s\n' "${passos[@]}"; fi
}
# Tanca els serveis, marca el desplegament com a incomplet i diu on és la còpia de seguretat.
deployment_failed() {
    local code=$1 estat='La web i el correu no s’han aturat.'
    trap - ERR INT TERM
    set +e
    if [[ "${admission_managed:-0}" == 1 ]]; then
        estat='La web i el correu estan aturats.'
        admission_fail_closed || echo 'ATENCIÓ: comprova a mà que la web i Haraka estiguin aturats.' >&2
    fi
    # Torna a posar el bloqueig encara que hagi fallat l'última comprovació.
    if [[ "$mutations_started" == 1 ]]; then printf '%s\n' "$backup" > "$state_dir/incomplete"; fi
    if [[ -f "$backup/manifest.json" ]]; then "$python" "$snapshot_tool" mark "$backup" "$phase" failed; fi
    resum ERROR
    echo "ERROR: s'ha aturat a la fase $phase. $estat"
    echo "El motiu és just abans del resum. No el tornis a llançar sense revisar-ho."
    echo "Còpia de seguretat: $backup"
    exit "$code"
}
