"""Primeres proves: engega una còpia de Mailpit en ports locals temporals."""
import contextlib
import json
import os
from pathlib import Path
import shutil
import smtplib
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.request


@contextlib.contextmanager
def process(args, log):
    with subprocess.Popen(args, stdout=log, stderr=subprocess.STDOUT) as child:
        try:
            yield child
        finally:
            child.terminate()
            try:
                child.wait(timeout=6)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


def ready(child, port):
    for _ in range(100):
        if child.poll() is not None:
            raise RuntimeError(f"Service exited before listening on {port}")
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=1):
                return
        except OSError:
            time.sleep(.1)
    raise TimeoutError(port)


def check_network():
    if {name for _, name in socket.if_nameindex()} != {"lo"}:
        raise RuntimeError("Private network with loopback only required")
    for flag in ("-4", "-6"):
        routes = subprocess.run(["ip", flag,
                                 "route", "show", "table", "all", "type", "unicast"],
                                check=True, capture_output=True, text=True)
        if routes.stdout.strip():
            raise RuntimeError("Unexpected routes")
    print("Network: lo only, no IPv4 or IPv6 unicast routes", flush=True)


def check_ports(*ports):
    rows = subprocess.check_output(["ss", "-Hltn"], text=True).splitlines()
    bound = {row.split()[3] for row in rows}
    if bound != {f"127.0.0.1:{port}" for port in ports}:
        raise RuntimeError("Unexpected listeners")
    print("Listeners:", *sorted(bound))


def validate(snapshot, work, log):
    if snapshot.stat().st_mode & 0o077:
        raise PermissionError("Private backup required")
    wal = Path(str(snapshot) + "-wal")
    if wal.exists() and wal.stat().st_size:
        raise ValueError("A standalone snapshot without pending WAL is required")
    with contextlib.closing(sqlite3.connect(snapshot.as_uri() + "?mode=ro&immutable=1", uri=True)) as src:
        if src.execute("pragma integrity_check").fetchall() != [("ok",)]:
            raise ValueError("Invalid snapshot")
        original = set(src.execute("select ID from mailbox"))
        if not original:
            raise ValueError("Empty snapshot")
        with contextlib.closing(sqlite3.connect(work / "test.db")) as dst:
            src.backup(dst)
    app = work / "haraka"
    os.environ.update(HOME=str(work), TMPDIR=str(work))
    (app / "config").mkdir(parents=True)
    for name in ("connection.ini", "host_list", "log.ini", "me", "plugins", "queue_dir",
                 "relay_acl_allow", "smtp.ini", "smtp_forward.ini"):
        shutil.copyfile(Path("base-haraka/config") / name, app / "config" / name)
    version = json.loads(Path("/usr/lib/node_modules/Haraka/package.json").read_text())["version"]
    if version != "3.4.4":
        raise ValueError("Expected Haraka 3.4.4")
    print("Haraka", version, "standalone SQLite copy verified")
    with contextlib.ExitStack() as stack:
        sockets = [stack.enter_context(socket.socket()) for _ in range(3)]
        for sock in sockets:
            sock.bind(("127.0.0.1", 0))
        smtp, relay, web = [sock.getsockname()[1] for sock in sockets]
    cfg = app / "config"
    (cfg / "queue_dir").write_text(str(work / "queue") + "\n")
    for name, old, new in (("smtp.ini", "listen=127.0.0.1:587", f"listen=127.0.0.1:{smtp}"),
                           ("smtp_forward.ini", "port=1025", f"port={relay}")):
        path = cfg / name
        data = path.read_text()
        if data.count(old) != 1:
            raise ValueError(name)
        path.write_text(data.replace(old, new))
    mailpit = ["/usr/local/bin/mailpit", "--smtp", f"127.0.0.1:{relay}", "--listen",
               f"127.0.0.1:{web}", "--database", work / "test.db",
               "--disable-version-check", "--max", "0"]
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def ids():
        with opener.open(f"http://127.0.0.1:{web}/api/v1/messages", timeout=4) as response:
            data = json.load(response)
            if data["total"] != len(data["messages"]):
                raise ValueError("Snapshot requires pagination")
            return {(m["ID"],) for m in data["messages"]}

    with process(mailpit, log) as receiver:
        ready(receiver, web)
        if ids() != original:
            raise ValueError("Restored IDs differ")
        print("Restored IDs verified:", len(original))
        with process(["node", "/usr/bin/haraka", "-c", app], log) as server:
            ready(server, smtp)
            check_ports(smtp, relay, web)
            with smtplib.SMTP("127.0.0.1", smtp, timeout=10) as client:
                if client.ehlo()[0] != 250 or client.esmtp_features.get("size") != "26214400" or any(
                        client.has_extn(x) for x in ("auth", "starttls")):
                    raise ValueError("Unexpected capabilities")
                client.sendmail("lab@projecte.test", "test@destinacio.invalid",
                                "Subject: IMPL-001\r\n\r\nTest\r\n")
                print("DATA 250, SIZE 26214400, AUTH/STARTTLS absent")
            after = ids()
            if not original < after or len(after) != len(original) + 1:
                raise ValueError("Delivery mismatch")
    with process(mailpit, log) as receiver:
        ready(receiver, web)
        check_ports(relay, web)
        if ids() != after:
            raise ValueError("Restart mismatch")
        print("Restart verified:", len(after), "IDs")


if __name__ == "__main__":
    if os.geteuid() == 0:
        raise PermissionError("Unprivileged account required")
    os.umask(0o077)
    check_network()
    with tempfile.TemporaryDirectory() as directory, tempfile.TemporaryFile() as output:
        validate(Path(sys.argv[1]).resolve(), Path(directory), output)
