import pytest

from scraper import scraper


@pytest.mark.parametrize("text, value", [("$1,099.00", 1099), ("749.99", 749.99), (" $ 5 ", 5)])
def test_reads_a_price(text, value):
    assert scraper.price(text) == value


# Version 1 dropped everything but digits, so "from 5 to 9" was 59, and an empty cell was free.
@pytest.mark.parametrize("text", ["", "call us", "0.00", "from 5 to 9", "1.2.3", "-5"])
def test_refuses_what_is_not_a_price(text):
    with pytest.raises(ValueError):
        scraper.price(text)


def test_skips_a_broken_row_and_says_why():
    row = "<tr><td>Lamp</td><td>Shop</td><td>{}</td><td>9.99</td><td>Same</td><td>2024-11-28</td></tr>"
    page = f'<table class="product-table" data-category="Home & Garden"><tbody>{row.format("9.99")}{row.format("sold out")}<tr><td>Half</td></tr></tbody></table>'
    rows, skipped = scraper.read(page)
    assert [r["competitor_price"] for r in rows] == [9.99]
    assert len(skipped) == 2 and "sold out" in skipped[0]


def test_reads_the_whole_page():
    rows, skipped = scraper.read(scraper.PAGE.read_text(encoding="utf-8"))
    assert (len(rows), skipped) == (43, [])
