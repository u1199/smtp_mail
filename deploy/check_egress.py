"""Primeres proves: comprova les regles del tallafoc amb connexions locals."""
import errno
import ipaddress
import json
import socket
import subprocess


def output(*args):
    return json.loads(subprocess.check_output(args))


def counters(family):
    rules = output("nft", "-j", "list", "chain", "inet", "proj2_smtp_lab", "output")
    for item in rules["nftables"]:
        expr = item.get("rule", {}).get("expr", [])
        if any(e.get("match", {}).get("left", {}).get("payload", {}).get("protocol") == family
               for e in expr) and any("reject" in e for e in expr):
            return next(e["counter"]["packets"] for e in expr if "counter" in e)
    raise RuntimeError("Missing address reject counter")


def test(family, protocol, flag):
    interfaces = output("ip", "-j", flag, "addr", "show", "up", "scope", "global")
    address = next(info["local"] for nic in interfaces if nic["ifname"] != "lo"
                   for info in nic["addr_info"] if not ipaddress.ip_address(info["local"]).is_loopback)
    with socket.socket(family) as receiver:
        receiver.bind((address, 0))
        receiver.listen()
        receiver.settimeout(2)
        endpoint = receiver.getsockname()
        with socket.socket(family) as control:
            control.settimeout(2)
            control.connect(endpoint)
            with receiver.accept()[0] as accepted:
                if accepted.getpeername() != control.getsockname():
                    raise RuntimeError("Unexpected client")
        print(protocol, "positive TCP control OK", flush=True)
        for account in ("proj2-haraka", "proj2-mailpit"):
            before = counters(protocol)
            result = subprocess.check_output([
                "runuser", "-u", account, "--", "python3", "-I", "-c",
                "import socket,sys; s=socket.socket(int(sys.argv[1])); s.settimeout(2); "
                "print(s.connect_ex((sys.argv[2],int(sys.argv[3]))))",
                str(int(family)), address, str(endpoint[1])])
            if int(result) not in (errno.ECONNREFUSED, errno.EACCES, errno.EPERM):
                raise RuntimeError("No explicit TCP rejection")
            if counters(protocol) <= before:
                raise RuntimeError("No nft counter increment")
            receiver.settimeout(.1)
            try:
                receiver.accept()[0].close()
            except TimeoutError:
                print(protocol, account, "rejected, nft counter increased, no delivery", flush=True)
            else:
                raise RuntimeError("Unexpected TCP delivery")


test(socket.AF_INET, "ip", "-4")
test(socket.AF_INET6, "ip6", "-6")
