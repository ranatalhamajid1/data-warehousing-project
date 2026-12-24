"""Loads the CSV files into the raw layer of the warehouse and counts what arrived.

    python etl/load.py             a DuckDB file, data/retail_dw.duckdb
    python etl/load.py snowflake   Snowflake, using the SNOWFLAKE_* settings
"""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
WAREHOUSE = DATA / "retail_dw.duckdb"

TABLES = {
    "customers": {"customer_id": "varchar", "first_name": "varchar", "last_name": "varchar", "gender": "varchar",
                  "email": "varchar", "city": "varchar", "country": "varchar", "registration_date": "date"},
    "products": {"product_id": "varchar", "product_name": "varchar", "category": "varchar",
                 "retail_price": "decimal(10,2)", "base_cost": "decimal(10,2)"},
    "orders": {"order_id": "varchar", "customer_id": "varchar", "order_date": "date"},
    "order_items": {"order_item_id": "varchar", "order_id": "varchar", "product_id": "varchar",
                    "quantity": "integer", "unit_price": "decimal(10,2)"},
    "competitor_prices": {"category": "varchar", "product_name": "varchar", "competitor_name": "varchar",
                          "competitor_price": "decimal(10,2)", "our_price": "decimal(10,2)", "checked_on": "date"},
}


def rows_in(path):
    import csv

    with open(path, newline="", encoding="utf-8") as file:
        return sum(1 for _ in csv.reader(file)) - 1


def columns(table):
    return ", ".join(f"{name} {kind}" for name, kind in TABLES[table].items())


def duckdb_warehouse():
    import duckdb

    WAREHOUSE.unlink(missing_ok=True)
    with duckdb.connect(str(WAREHOUSE)) as db:
        db.execute("create schema raw")
        for table in TABLES:
            db.execute(f"create table raw.{table} ({columns(table)})")
            # Any value that doesn't fit its column stops the load.
            db.execute(f"copy raw.{table} from '{(DATA / f'{table}.csv').as_posix()}' (header, delimiter ',')")
            yield table, db.execute(f"select count(*) from raw.{table}").fetchone()[0]


def snowflake_warehouse():
    import snowflake.connector

    settings = {key: os.environ[f"SNOWFLAKE_{key.upper()}"] for key in ("account", "user", "password")}
    with snowflake.connector.connect(
        **settings,
        role=os.environ.get("SNOWFLAKE_ROLE", "RETAIL_ETL"),
        warehouse=os.environ.get("SNOWFLAKE_WAREHOUSE", "RETAIL_WH"),
        database=os.environ.get("SNOWFLAKE_DATABASE", "RETAIL_DW"),
        schema="RAW",
    ) as connection:
        db = connection.cursor()
        for table in TABLES:
            db.execute(f"create or replace table raw.{table} ({columns(table)})")
            db.execute(f"put 'file://{(DATA / f'{table}.csv').as_posix()}' @raw.%{table} overwrite = true")
            db.execute(f"copy into raw.{table} file_format = (type = csv skip_header = 1 field_optionally_enclosed_by = '\"') on_error = abort_statement purge = true")
            yield table, db.execute(f"select count(*) from raw.{table}").fetchone()[0]


def main(target="duckdb"):
    for table, loaded in (snowflake_warehouse if target == "snowflake" else duckdb_warehouse)():
        expected = rows_in(DATA / f"{table}.csv")
        print(f"  raw.{table:<18} {loaded:>8,} of {expected:,}")
        if loaded != expected:
            raise SystemExit(f"{table}: {expected - loaded:,} rows are missing")


if __name__ == "__main__":
    main(*sys.argv[1:2])
