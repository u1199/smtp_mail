"""Primeres proves: comprova els comptes, els serveis i els ports del laboratori."""
import subprocess


def command(*args):
    return subprocess.check_output(args, text=True).strip()


def require(ok, label):
    if not ok:
        raise SystemExit(label)


def inventory():
    for account in ("proj2-haraka", "proj2-mailpit"):
        pid = command("systemctl", "show", account, "-p", "MainPID", "--value")
        require(pid != "0" and command("ps", "-o", "user:32=", "-p", pid) == account, account)
    expected = {"127.0.0.1:" + p for p in ("587", "1025", "8025")}
    rows = command("ss", "-Hltn", "( sport = :587 or sport = :1025 or sport = :8025 )")
    require(sorted(row.split()[3] for row in rows.splitlines()) == sorted(expected), "listeners")
    rules = command("nft", "list", "table", "inet", "proj2_smtp_lab")
    require("ip daddr" in rules and "ip6 daddr" in rules and rules.count("reject") >= 3, "nft")
    print("Accounts, 127.0.0.1 listeners and inet rules verified")


inventory()
