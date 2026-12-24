"""Reads competitor prices out of a saved web page into data/competitor_prices.csv."""

import csv
import re
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
PAGE = Path(__file__).with_name("competitor_products.html")
FIELDS = ["category", "product_name", "competitor_name", "competitor_price", "our_price", "checked_on"]


def price(text):
    """'$1,099.00' -> 1099.0. Anything that isn't one price above zero is an error, never 0."""
    found = re.fullmatch(r"\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s*", text)
    value = float(found[1].replace(",", "") + (found[2] or "")) if found else 0
    if value <= 0:
        raise ValueError(f"not a price: {text!r}")
    return value


def read(html):
    """Returns the rows that make sense, and a reason for each one that doesn't."""
    rows, skipped = [], []
    for table in BeautifulSoup(html, "html.parser").select("table.product-table"):
        for row in table.select("tbody tr"):
            cells = row.select("td")
            text = [cell.get_text(strip=True) for cell in cells]
            try:
                rows.append({
                    "category": table["data-category"],
                    "product_name": text[0],
                    "competitor_name": text[1],
                    "competitor_price": price(cells[2].get("data-price") or text[2]),
                    "our_price": price(text[3]),
                    "checked_on": date.fromisoformat(text[5]).isoformat(),
                })
            except (IndexError, KeyError, ValueError) as error:
                skipped.append(f"{' | '.join(text)[:80]}: {error}")
    return rows, skipped


def main():
    rows, skipped = read(PAGE.read_text(encoding="utf-8"))
    if not rows:
        raise SystemExit("No prices found. Has the page changed?")
    out = ROOT / "data" / "competitor_prices.csv"
    out.parent.mkdir(exist_ok=True)
    with open(out, "w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"Read {len(rows)} prices, skipped {len(skipped)}")
    for reason in skipped:
        print("  ", reason)


if __name__ == "__main__":
    main()
