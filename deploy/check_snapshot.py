"""Primeres proves: comprova una còpia sense escriure cap dada dels correus."""
from collections import Counter
from pathlib import Path
import sqlite3
import sys

saved, active = map(Path, sys.argv[1:])
wal = Path(str(saved) + "-wal")
if wal.exists() and wal.stat().st_size:
    raise SystemExit("Backup has pending WAL")
snapshot = sqlite3.connect(saved.as_uri() + "?mode=ro&immutable=1", uri=True)
live = sqlite3.connect(active.as_uri() + "?mode=ro", uri=True, timeout=2)
live.execute("BEGIN")
for db in (snapshot, live):
    if db.execute("pragma integrity_check").fetchall() != [("ok",)]:
        raise SystemExit("SQLite integrity check failed")
for table in ("mailbox", "mailbox_data"):
    query = "select * from " + table
    rows = snapshot.execute(query).fetchall()
    if len(rows) != 2 or Counter(rows) != Counter(live.execute(query)):
        raise SystemExit("Messages changed")
print("SQLite integrity, 2 original messages and contents OK")
