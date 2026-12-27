#!/bin/bash
# Shared activation barrier. Sourcing is read-only. Uses persistent manager-side
# conditions: service UIDs cannot traverse the private deployment state directory.
admission_defaults() {
  state_dir=${state_dir:-/var/lib/proj2-deploy}
  unit_dir=${unit_dir:-/etc/systemd/system}
  api_unit=${api_unit:-proj2-api}
  smtp_unit=${smtp_unit:-proj2-haraka}
}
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
admission_begin() {
  admission_gate
  admission_stop
}
admission_fail_closed() {
  admission_defaults
  # Marker first, even if a later daemon-reload or stop fails.
  install -d -m 0700 "$state_dir"
  : > "$state_dir/admission-blocked"
  systemctl stop "$api_unit" "$smtp_unit"
}
admission_open() {
  admission_defaults
  # Caller must validate schema, both plugin copies, runtime and service access.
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
