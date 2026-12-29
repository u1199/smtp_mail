#!/bin/bash
# Tanca i obre l'API i Haraka durant el desplegament. Carregar aquest fitxer no canvia res.
# Mentre existeixi el fitxer 'admission-blocked', systemd no els deixa arrencar, ni tan sols si es reinicia el servidor.

# Valors per defecte. Els tests en posen uns altres.
admission_defaults() {
  state_dir=${state_dir:-/var/lib/proj2-deploy}
  unit_dir=${unit_dir:-/etc/systemd/system}
  api_unit=${api_unit:-proj2-api}
  smtp_unit=${smtp_unit:-proj2-haraka}
}
# Posa el bloqueig.
admission_gate() {
  admission_defaults
  install -d -m 0700 "$state_dir"
  : > "$state_dir/admission-blocked"
  local unit
  for unit in "$api_unit" "$smtp_unit"; do
    install -d -m 0755 "$unit_dir/$unit.service.d"
    printf '[Unit]\nConditionPathExists=!%s/admission-blocked\n' "$state_dir" > "$unit_dir/$unit.service.d/admission.conf"
    chmod 0644 "$unit_dir/$unit.service.d/admission.conf"
  done
  systemctl daemon-reload
}
# Atura els dos serveis i comprova que no en quedi cap procés.
admission_stop() {
  local unit status
  for unit in "$api_unit" "$smtp_unit"; do
    [[ $(systemctl show "$unit" -p KillMode --value) == control-group ]] || return 1
  done
  systemctl stop "$api_unit" "$smtp_unit"
  for unit in "$api_unit" "$smtp_unit"; do
    status=$(systemctl show "$unit" -p ActiveState --value)
    [[ "$status" == inactive || "$status" == failed ]] || return 1
    [[ $(systemctl show "$unit" -p MainPID --value) == 0 ]] || return 1
  done
}
# Bloqueja i atura: és el que crida deploy.sh.
admission_begin() {
  admission_gate
  admission_stop
}
# Si el desplegament falla: tot aturat i bloquejat.
admission_fail_closed() {
  admission_defaults
  # Primer el bloqueig, per si falla l'aturada.
  install -d -m 0700 "$state_dir"
  : > "$state_dir/admission-blocked"
  systemctl stop "$api_unit" "$smtp_unit"
}
# Treu el bloqueig i engega primer Haraka i després l'API.
admission_open() {
  admission_defaults
  # Abans de cridar-la, deploy.sh ja ho ha de tenir tot comprovat.
  [[ -f "$state_dir/admission-blocked" ]] || return 1
  local unit
  for unit in "$smtp_unit" "$api_unit"; do
    if systemctl is-failed --quiet "$unit"; then systemctl reset-failed "$unit"; fi
  done
  rm "$state_dir/admission-blocked"
  systemctl start "$smtp_unit"
  systemctl is-active --quiet "$smtp_unit"
  systemctl start "$api_unit"
  systemctl is-active --quiet "$api_unit"
}
