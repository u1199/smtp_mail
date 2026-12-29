"""Primeres proves: comprova que el servidor torna a respondre, sense TLS, després de tirar enrere."""
import smtplib
import time

for _ in range(50):
    try:
        with smtplib.SMTP("127.0.0.1", 587, timeout=4) as client:
            if client.ehlo()[0] != 250 or client.has_extn("starttls") or client.noop()[0] != 250:
                raise RuntimeError("IMPL-001 profile")
            break
    except OSError:
        time.sleep(.5)
else:
    raise RuntimeError("recovery failed")
