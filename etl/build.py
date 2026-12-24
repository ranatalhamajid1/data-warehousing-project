"""Builds everything the website needs, from nothing:

    made-up shop + scraped prices -> raw -> dbt models and tests -> data/shop.duckdb

data/shop.duckdb is the copy the website reads. It has the marts and analytics layers and
no raw data, so no email address ever reaches the web server.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from etl import generate, load  # noqa: E402
from scraper import scraper  # noqa: E402

ROOT = load.ROOT
DBT = ROOT / "dbt_project"
SHOP = ROOT / "data" / "shop.duckdb"
LAYERS = ("marts", "analytics")


def dbt(*words):
    command = [sys.executable, "-c", "from dbt.cli.main import cli; cli()", *words, "--profiles-dir", str(DBT), "--project-dir", str(DBT)]
    env = {**os.environ, "DBT_SEND_ANONYMOUS_USAGE_STATS": "false", "DUCKDB_PATH": str(load.WAREHOUSE)}
    if subprocess.run(command, cwd=ROOT, env=env).returncode:
        raise SystemExit(f"dbt {words[0]} failed")


def report(db):
    """What dbt just did, model by model, for the site's page about how it's made."""
    results = {r["unique_id"]: r for r in json.loads((DBT / "target/run_results.json").read_text("utf-8"))["results"]}
    manifest = json.loads((DBT / "target/manifest.json").read_text("utf-8"))
    nodes = {**manifest["nodes"], **manifest["sources"]}
    tests = {}
    for node in manifest["nodes"].values():
        if node["resource_type"] == "test" and node["unique_id"] in results:
            home = node.get("attached_node") or (node["depends_on"]["nodes"] or [None])[-1]
            tests.setdefault(home, []).append(results[node["unique_id"]]["status"] == "pass")
    tables = []
    for key, node in nodes.items():
        if node["resource_type"] not in ("model", "source"):
            continue
        schema = node["schema"].lower()
        tables.append({
            "layer": schema, "name": node["name"], "about": node["description"],
            "rows": db.execute(f'select count(*) from warehouse."{schema}"."{node["name"]}"').fetchone()[0],
            "tests": len(tests.get(key, [])), "passed": sum(tests.get(key, [])),
            "from": [f'{nodes[k]["schema"].lower()}.{nodes[k]["name"]}' for k in node.get("depends_on", {}).get("nodes", []) if k in nodes],
        })
    order = ["raw", "staging", "marts", "analytics"]
    return sorted(tables, key=lambda t: (order.index(t["layer"]), t["name"]))


def publish():
    fresh = SHOP.with_suffix(".new")
    fresh.unlink(missing_ok=True)
    with duckdb.connect(str(fresh)) as db:
        db.execute(f"attach '{load.WAREHOUSE.as_posix()}' as warehouse (read_only)")
        built = report(db)
        for layer in LAYERS:
            db.execute(f"create schema {layer}")
            for (name,) in db.execute("select table_name from duckdb_tables() where database_name = 'warehouse' and schema_name = ? order by 1", [layer]).fetchall():
                db.execute(f"create table {layer}.{name} as from warehouse.{layer}.{name}")
        db.execute("create table build as select ? as report", [json.dumps(built)])
    fresh.replace(SHOP)
    print(f"Wrote {SHOP.relative_to(ROOT)} ({SHOP.stat().st_size / 1e6:.1f} MB)")


def main():
    generate.main()
    scraper.main()
    load.main()
    if not (DBT / "dbt_packages").exists():
        dbt("deps")
    dbt("build", "--quiet")
    publish()


if __name__ == "__main__":
    main()
