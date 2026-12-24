"""Reads data/shop.duckdb. Nothing in here can write to it."""

import threading
from datetime import date
from decimal import Decimal
from pathlib import Path

import duckdb

SHOP = Path(__file__).resolve().parent.parent / "data" / "shop.duckdb"
# Set one by one, in this order: once external access is off the temp directory can't be
# changed, and once the configuration is locked nothing can.
LIMITS = {
    "memory_limit": "160MB",
    "threads": "2",
    "temp_directory": "",  # a query that needs more memory fails instead of filling the disk
    "enable_external_access": "false",  # no files, no web addresses, no other databases
    "autoinstall_known_extensions": "false",
    "autoload_known_extensions": "false",
    "allow_community_extensions": "false",
    "lock_configuration": "true",
}


class TooSlow(Exception):
    pass


def plain(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, date):
        return value.isoformat()
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return value if value == value and abs(value) != float("inf") else None
    return str(value)[:500]


class Warehouse:
    def __init__(self, path=SHOP):
        if not Path(path).exists():
            raise SystemExit(f"{path} isn't there yet. Run: python etl/build.py")
        self.db = duckdb.connect(str(path), read_only=True)
        for name, value in LIMITS.items():
            self.db.execute(f"set {name} = '{value}'")

    def rows(self, sql, values=None):
        """For the site's own queries."""
        cursor = self.db.cursor()
        try:
            result = cursor.execute(sql, values or [])
            names = [column[0] for column in result.description]
            return [dict(zip(names, map(plain, row))) for row in result.fetchall()]
        finally:
            cursor.close()

    def answer(self, sql, most=200, seconds=5):
        """For a visitor's query: stops after `seconds` and hands back at most `most` rows."""
        cursor = self.db.cursor()
        stopped = threading.Event()

        def stop():
            stopped.set()
            cursor.interrupt()

        timer = threading.Timer(seconds, stop)
        timer.start()
        try:
            result = cursor.execute(sql)
            columns = [column[0] for column in result.description]
            found = result.fetchmany(most + 1)
        except duckdb.InterruptException:
            raise TooSlow from None
        except duckdb.Error:
            if stopped.is_set():
                raise TooSlow from None
            raise
        finally:
            timer.cancel()
            cursor.close()
        rows = [[v[:500] if isinstance(v, str) else v for v in map(plain, row)] for row in found[:most]]
        return {"columns": columns, "rows": rows, "more": len(found) > most}
