import pytest

from app.safe_sql import NotAllowed, check

TABLES = {"marts.fct_sales", "marts.dim_product", "analytics.daily_revenue"}


@pytest.mark.parametrize("sql", [
    "select 1",
    "select * from marts.fct_sales;",
    "SELECT count(*) FROM Marts.FCT_Sales -- a comment",
    "with days as (select * from analytics.daily_revenue) select max(revenue) from days",
    "select category from marts.fct_sales union all select category from marts.dim_product",
    "select * from marts.fct_sales f join marts.dim_product p on f.product_id = p.product_id",
    # Version 1 refused these for the words in them.
    "select 'drop table' as create_date from marts.dim_product",
    "select product_name as \"update\" from marts.dim_product",
])
def test_lets_a_reading_query_through(sql):
    assert check(sql, TABLES)


@pytest.mark.parametrize("sql", [
    "", "   ", ";", "not sql at all (",
    "drop table marts.fct_sales", "delete from marts.fct_sales", "update marts.fct_sales set revenue = 0",
    "insert into marts.fct_sales select * from marts.fct_sales", "create table x as select 1", "create view v as select 1",
    "select 1; drop table marts.fct_sales", "select 1; select 2",
    "with gone as (delete from marts.fct_sales returning *) select * from gone",
    "pragma database_list", "set memory_limit = '9GB'", "attach 'x.db'", "copy marts.fct_sales to 'x.csv'", "install httpfs", "load httpfs",
    "call pragma_version()", "explain analyze select 1", "export database 'x'", "checkpoint", "vacuum",
    "select * from read_csv('/etc/passwd')", "select * from 'data/customers.csv'", "select * from read_text('.env')",
    "select * from glob('*')", "select * from duckdb_settings()", "select * from range(100000000)", "select * from generate_series(1, 9)",
    "select * from raw.customers", "select * from staging.stg_customers", "select * from main.build", "select * from build",
    "select * from information_schema.tables", "select * from pg_catalog.pg_class", "select * from shop.marts.fct_sales",
    "select * from fct_sales", "select * from marts.nothing", "select (select report from main.build)",
    "select getenv('GEMINI_API_KEY')", "select current_setting('memory_limit')", "select read_text('.env')",
    "with recursive n as (select 1 as x union all select x + 1 from n) select * from n",
    "select " + "1 + " * 2000 + "1", "select " + "(" * 900 + "1" + ")" * 900,
])
def test_stops_everything_else(sql):
    with pytest.raises(NotAllowed) as reason:
        check(sql, TABLES)
    assert str(reason.value).endswith(".")
