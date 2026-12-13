"""SMTP client for the loopback lab. Always validate chain and DNS identity."""
import argparse
import json
import secrets
import smtplib
import ssl
import time
import urllib.request

HOST = "correu.projecte.test"
FROM = "lab@projecte.test"
TO = "test@projecte.test"
http = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def require(ok, label):
    if not ok:
        raise RuntimeError(label)


def messages():
    with http.open("http://127.0.0.1:8025/api/v1/messages?limit=100", timeout=4) as response:
        data = json.load(response)
    rows = {m["ID"]: m["Subject"] for m in data["messages"]}
    require(len(rows) == data["total"], "Mailpit pagination")
    return rows


def connect():
    client = smtplib.SMTP(local_hostname="client.projecte.test", timeout=8)
    require(client.connect("127.0.0.1", 587)[0] == 220, "banner")
    return client


def ehlo(client, tls=False):
    require(client.ehlo()[0] == 250 and client.has_extn("starttls") != tls
            and not client.has_extn("auth") and client.esmtp_features.get("size") == "26214400",
            "EHLO profile")


def upgrade(client, ca, host=HOST, exact=False):
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    if exact:
        ctx.maximum_version = ctx.minimum_version
    if ca:
        ctx.load_verify_locations(cafile=ca)
    # smtplib uses _host for SNI and hostname verification after connect().
    client._host = host
    client.starttls(context=ctx)
    ehlo(client, True)
    cert = client.sock.getpeercert()
    require(("DNS", HOST) in cert["subjectAltName"], "SAN")
    print("STARTTLS verified", host, client.sock.version(), client.sock.cipher()[0],
          "expires", cert["notAfter"])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ca")
    parser.add_argument("--send", action="store_true")
    args = parser.parse_args()
    deadline = time.monotonic() + 30
    while True:
        try:
            client = connect()
            before = messages()
            break
        except OSError:
            if time.monotonic() >= deadline:
                raise
            time.sleep(.5)
    with client:
        ehlo(client)
        require(client.noop()[0] == 250, "NOOP")
        code, reason = client.mail(FROM)
        print("EHLO STARTTLS SIZE 26214400 AUTH absent. MAIL plaintext", code, reason)
        require(500 <= code < 600 and b"STARTTLS" in reason, "plaintext accepted")
    for ca, host, codes in [(None, HOST, (19, 20, 21)), (args.ca, "wrong.invalid", (62,))]:
        client = connect()
        try:
            ehlo(client)
            upgrade(client, ca, host)
        except ssl.SSLCertVerificationError as error:
            require(error.verify_code in codes, str(error))
            print("Expected rejection", error.verify_message)
        else:
            raise RuntimeError("invalid trust or identity accepted")
        finally:
            client.close()
    with connect() as client:
        ehlo(client)
        upgrade(client, args.ca, exact=True)
    require(messages() == before, "mailbox changed during negatives")
    with connect() as client:
        ehlo(client)
        upgrade(client, args.ca)
        if args.send:
            subject = "IMPL-002 STARTTLS " + secrets.token_hex(8)
            require(not client.sendmail(FROM, TO, f"Subject: {subject}\r\n\r\nLocal TLS test\r\n"), "DATA")
    for _ in range(40):
        after = messages()
        if len(after) == len(before) + int(args.send):
            break
        time.sleep(.25)
    require(before.items() <= after.items(), "previous mail changed")
    if args.send:
        require(len(after) == len(before)+1 and subject in after.values(), "delivery missing")
        print("DATA 250, Mailpit received", subject)
    else:
        require(after == before, "unexpected delivery")
    print("Mailpit IDs preserved", len(before), "total", len(after))


if __name__ == "__main__":
    main()
