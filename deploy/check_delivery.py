"""Primeres proves: comprova el laboratori i envia un sol correu local de prova."""
import json
from pathlib import Path
import smtplib
import sqlite3
import subprocess
import sys
import time
import urllib.request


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


def ids():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open("http://127.0.0.1:8025/api/v1/messages", timeout=3) as response:
        data = json.load(response)
    require(data["total"] == len(data["messages"]), "API pagination")
    return {m["ID"] for m in data["messages"]}


snapshot = Path(sys.argv[1])
db = sqlite3.connect(snapshot.as_uri() + "?mode=ro&immutable=1", uri=True)
original = {row[0] for row in db.execute("select ID from mailbox")}
require(len(original) == 2, "unexpected snapshot")
record = Path("/run/proj2-lab-restart.json")
for attempt in range(40):
    try:
        with smtplib.SMTP("127.0.0.1", 587, timeout=4) as client:
            require(client.ehlo()[0] == 250 and client.esmtp_features.get("size") == "26214400"
                    and not client.has_extn("auth") and not client.has_extn("starttls"), "EHLO")
            require(client.noop()[0] == 250, "NOOP")
            before = ids()
            with smtplib.SMTP("127.0.0.1", 1025, timeout=4) as receiver:
                require(receiver.ehlo()[0] == 250, "Mailpit SMTP")
            break
    except OSError:
        time.sleep(.5)
else:
    raise SystemExit("Service not ready")
if "--recovery" in sys.argv:
    require(command("systemctl", "is-active", "haraka.service") == "active", "Haraka")
    require(original <= before, "Original messages missing from Mailpit API")
    print("Haraka EHLO/NOOP, Mailpit SMTP and HTTP, both original IDs verified")
    sys.exit(0)
inventory()
if "--restart" in sys.argv:
    require(before == set(json.loads(record.read_text())) and original < before, "restart")
    record.unlink()
    print("Persistence verified: 3 IDs, including both originals")
else:
    require(before == original, "Restored IDs")
    with smtplib.SMTP("127.0.0.1", 587, timeout=10) as client:
        client.sendmail("lab@projecte.test", "test@destinacio.invalid",
                        "Subject: IMPL-001 local\r\n\r\nTest\r\n")
    after = ids()
    require(original < after and len(after) == 3, "Delivery")
    with record.open("x") as stream:
        json.dump(sorted(after), stream)
    print("SMTP DATA 250, SIZE 26214400, AUTH/STARTTLS absent")
