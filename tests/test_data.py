"""What the numbers should look like once everything is built."""

from etl import generate, load


def one(shop, sql):
    return next(iter(shop.rows(sql)[0].values()))


def test_nothing_is_lost_between_the_files_and_the_site(shop):
    import csv

    with open(load.DATA / "order_items.csv", newline="", encoding="utf-8") as file:
        cents = sum(int(r["quantity"]) * round(float(r["unit_price"]) * 100) for r in csv.DictReader(file))
    assert round(one(shop, "select sum(revenue) from marts.fct_sales") * 100) == cents
    assert round(one(shop, "select sum(revenue) from analytics.product_months") * 100) == cents


def test_the_shop_has_ordinary_customers(shop):
    # In version 1 one customer placed 73% of the orders and 9,729 placed none.
    assert one(shop, "select max(orders) from marts.dim_customer") < 200
    assert one(shop, "select count(*) from marts.dim_customer where orders > 0") > 7000


def test_december_beats_february(shop):
    # Version 1 worked out these seasons and then never used them.
    months = {r["m"]: r["r"] for r in shop.rows("select month_number as m, sum(revenue) as r from analytics.category_months group by 1")}
    assert months[12] > 1.5 * months[2]
    toys = {r["m"]: r["r"] for r in shop.rows("select month_number as m, revenue as r from analytics.category_months where category = 'Toys'")}
    assert max(toys, key=toys.get) == 12


def test_no_email_address_reaches_the_site(shop):
    columns = shop.rows("select table_schema as s, column_name as c from information_schema.columns")
    assert {r["s"] for r in columns} == {"main", "marts", "analytics"}
    assert not [r for r in columns if "email" in r["c"].lower()]


def test_the_same_seed_gives_the_same_shop():
    import numpy as np
    from faker import Faker

    def make():
        fake = Faker()
        fake.seed_instance(1)
        return generate.products(np.random.default_rng(1), fake)

    first = make()
    assert first == make()
    assert all(0 < float(cost) < float(price) for *_, price, cost in first)
    assert len({name for _, name, *_ in first}) == len(first) == 500


def test_every_data_test_passed(shop):
    import json

    tables = json.loads(shop.rows("select report from main.build")[0]["report"])
    assert sum(t["tests"] for t in tables) == sum(t["passed"] for t in tables) >= 60
    assert {t["layer"] for t in tables} == {"raw", "staging", "marts", "analytics"}
