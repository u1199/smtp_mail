"""Primeres proves: copia la base de dades de Mailpit o la compara amb una còpia (--compare)."""
import pathlib
import sqlite3
import sys

directory = pathlib.Path(sys.argv[1])
live = sqlite3.connect("file:/var/lib/proj2-mailpit/mailpit.db?mode=ro", uri=True)
if "--compare" in sys.argv:
    copy = sqlite3.connect((directory / "mailpit.db").as_uri() + "?mode=ro&immutable=1", uri=True)
    if set(live.execute("select ID from mailbox")) != set(copy.execute("select ID from mailbox")):
        raise RuntimeError("Mailbox changed since backup")
else:
    copy = sqlite3.connect(directory / "mailpit.db")
    live.backup(copy)
if copy.execute("pragma integrity_check").fetchall() != [("ok",)]:
    raise RuntimeError("SQLite integrity")
ids = {r[0] for r in copy.execute("select ID from mailbox")}
if len(ids) != 3:
    raise RuntimeError("expected three original messages")
print("SQLite backup integrity ok, 3 IDs")
