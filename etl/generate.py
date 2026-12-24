"""Makes up one year of a shop: customers, products, orders and the lines on them.

The same seed always gives the same shop. Everybody and everything in it is invented,
except the 43 products read from scraper/competitor_products.html.
"""

import csv
from datetime import date, timedelta
from pathlib import Path

import numpy as np
from bs4 import BeautifulSoup
from faker import Faker

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SEED = 42
CUSTOMERS, PRODUCTS, ORDERS, LINES = 10_000, 500, 50_000, 150_000
FIRST_DAY, DAYS = date(2024, 1, 1), 366

# How much of the range is in each category, and the lowest and highest margin on a price.
CATEGORIES = {
    "Electronics": (0.16, 0.12, 0.30),
    "Clothing": (0.18, 0.35, 0.60),
    "Home & Garden": (0.15, 0.25, 0.50),
    "Sports": (0.12, 0.20, 0.45),
    "Books": (0.10, 0.30, 0.55),
    "Toys": (0.09, 0.30, 0.55),
    "Beauty": (0.08, 0.40, 0.65),
    "Food": (0.06, 0.20, 0.40),
    "Automotive": (0.03, 0.15, 0.35),
    "Office": (0.03, 0.25, 0.50),
}

# What a thing usually costs, so a notebook is never dearer than a desk.
THINGS = {
    "Electronics": {"Smart TV": (320, 900), "Laptop": (450, 1300), "Smartphone": (220, 950), "Tablet": (150, 700),
                    "Headphones": (35, 320), "Smartwatch": (80, 400), "Camera": (240, 900), "Speaker": (30, 220),
                    "Monitor": (130, 520), "Keyboard": (25, 140), "Mouse": (12, 90), "USB Hub": (12, 45), "Webcam": (25, 120)},
    "Clothing": {"Running Shoes": (60, 170), "Denim Jacket": (55, 140), "Yoga Pants": (28, 80), "Polo Shirt": (22, 90),
                 "Summer Dress": (35, 110), "Winter Coat": (110, 320), "Cap": (12, 35), "Hoodie": (32, 90),
                 "Leather Belt": (20, 60), "Blazer": (80, 220), "Skirt": (25, 80)},
    "Home & Garden": {"Coffee Maker": (45, 240), "Air Fryer": (60, 190), "Vacuum": (90, 480), "Bed Sheets": (30, 110),
                      "Cushion": (12, 40), "Wall Clock": (15, 70), "Candle": (8, 32), "Plant Pot": (7, 45),
                      "Tool Set": (30, 160), "Curtains": (25, 95), "Lamp": (20, 120), "Bath Towel": (9, 38), "Kitchen Scale": (14, 45)},
    "Sports": {"Yoga Mat": (18, 75), "Dumbbells": (35, 260), "Cycling Helmet": (35, 130), "Tennis Racket": (50, 240),
               "Basketball": (15, 50), "Football": (14, 60), "Jump Rope": (7, 28), "Fitness Tracker": (45, 180),
               "Water Bottle": (10, 45), "Foam Roller": (14, 45), "Kettlebell": (22, 95)},
    "Books": {"Business Guide": (14, 35), "Python Handbook": (28, 60), "History of Money": (12, 30), "Marketing Handbook": (16, 40),
              "Novel": (8, 20), "Cookbook": (16, 42), "Travel Guide": (12, 28), "Atlas": (24, 65)},
    "Toys": {"Building Set": (18, 150), "Board Game": (15, 60), "Action Figure": (9, 35), "Puzzle": (8, 30),
             "Remote Control Car": (24, 120), "Doll": (12, 45), "Science Kit": (18, 65), "Art Set": (10, 45), "Card Game": (6, 20)},
    "Beauty": {"Moisturiser": (12, 70), "Lip Gloss": (6, 28), "Mascara": (8, 32), "Foundation": (12, 48), "Perfume": (32, 160),
               "Hair Mask": (9, 36), "Nail Polish": (5, 18), "Serum": (15, 90), "Sunscreen": (9, 34)},
    "Food": {"Protein Powder": (22, 65), "Honey": (6, 22), "Coffee Beans": (9, 30), "Green Tea": (4, 18), "Nut Butter": (5, 15),
             "Dried Fruit": (4, 14), "Dark Chocolate": (3, 12), "Olive Oil": (8, 32)},
    "Automotive": {"Phone Mount": (10, 35), "Dash Cam": (45, 180), "Car Vacuum": (28, 90), "Seat Cover": (25, 110),
                   "Jump Starter": (55, 160), "Tyre Inflator": (28, 85)},
    "Office": {"Office Chair": (110, 420), "Standing Desk": (190, 560), "Desk Organiser": (12, 40), "Notebook": (4, 18),
               "Pen Set": (5, 30), "Whiteboard": (22, 110)},
}
SIZES = ["", "", "", "Mini", "Plus", "Classic", "Pro", "Lite", "Max"]

# How each category sells through the year, January to December. 1 is an ordinary month.
SEASONS = {
    "Electronics": [0.9, 0.8, 0.9, 0.9, 0.9, 0.9, 0.9, 1.0, 1.1, 1.0, 1.7, 1.5],
    "Clothing": [0.9, 0.8, 1.1, 1.1, 1.0, 0.9, 0.8, 1.0, 1.3, 1.2, 1.1, 1.1],
    "Home & Garden": [0.8, 0.8, 1.2, 1.5, 1.6, 1.3, 1.0, 0.9, 0.9, 0.9, 0.9, 0.9],
    "Sports": [1.8, 1.3, 1.1, 1.1, 1.1, 1.2, 1.1, 0.9, 0.9, 0.7, 0.7, 0.8],
    "Books": [1.0, 0.9, 0.9, 0.9, 0.8, 1.0, 1.2, 1.3, 1.3, 0.9, 0.9, 1.4],
    "Toys": [0.5, 0.6, 0.7, 0.8, 0.8, 0.9, 0.9, 0.8, 0.8, 1.0, 1.7, 2.9],
    "Beauty": [0.8, 1.4, 1.0, 1.0, 1.3, 1.0, 0.9, 0.8, 0.9, 0.9, 1.1, 1.5],
    "Food": [1.2, 1.0, 1.0, 1.0, 0.9, 0.9, 0.9, 0.9, 1.0, 1.0, 1.1, 1.4],
    "Automotive": [1.0, 1.0, 1.0, 1.0, 1.0, 1.3, 1.3, 1.1, 0.9, 1.0, 1.0, 0.9],
    "Office": [1.3, 1.0, 0.9, 0.9, 0.8, 0.8, 1.1, 1.8, 1.6, 1.0, 0.9, 0.7],
}
MONTHS = [0.80, 0.78, 0.90, 0.93, 0.97, 0.97, 0.95, 0.99, 1.02, 1.05, 1.28, 1.42]
WEEKDAYS = [0.88, 0.85, 0.90, 0.98, 1.12, 1.24, 1.03]  # Monday first
BLACK_FRIDAY = date(2024, 11, 29)

PLACES = {
    "United States": (0.35, ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Dallas", "Austin"]),
    "United Kingdom": (0.15, ["London", "Manchester", "Birmingham", "Glasgow", "Leeds"]),
    "Canada": (0.10, ["Toronto", "Vancouver", "Montreal", "Calgary"]),
    "Australia": (0.08, ["Sydney", "Melbourne", "Brisbane", "Perth"]),
    "Germany": (0.10, ["Berlin", "Hamburg", "Munich", "Cologne"]),
    "France": (0.07, ["Paris", "Lyon", "Marseille", "Toulouse"]),
    "India": (0.10, ["Mumbai", "Delhi", "Bangalore", "Hyderabad"]),
    "Brazil": (0.05, ["São Paulo", "Rio de Janeiro", "Salvador"]),
}


def write(name, header, rows):
    DATA.mkdir(exist_ok=True)
    with open(DATA / f"{name}.csv", "w", newline="", encoding="utf-8") as file:
        out = csv.writer(file, lineterminator="\n")
        out.writerow(header)
        out.writerows(rows)


def day_weights():
    weights = []
    for n in range(DAYS):
        day = FIRST_DAY + timedelta(days=n)
        weight = MONTHS[day.month - 1] * WEEKDAYS[day.weekday()]
        weight *= {0: 2.9, 1: 1.8, 2: 1.5, 3: 2.1}.get((day - BLACK_FRIDAY).days, 1)
        if day.month == 12:  # the rush before Christmas, then a quiet week
            weight *= 1.25 if 7 <= day.day <= 21 else 0.25 if day.day == 25 else 0.75 if day.day > 25 else 1
        weights.append(weight)
    return np.array(weights) / sum(weights)


def customers(rng, fake):
    names = list(PLACES)
    where = rng.choice(len(names), CUSTOMERS, p=[PLACES[n][0] for n in names])
    # Six in ten were customers before the year began.
    joined = np.where(rng.random(CUSTOMERS) < 0.6, -rng.integers(1, 2190, CUSTOMERS), rng.integers(0, 351, CUSTOMERS))
    rows = []
    for n in range(CUSTOMERS):
        gender = ("Female", "Male", "Non-binary")[rng.choice(3, p=[0.49, 0.48, 0.03])]
        first = {"Female": fake.first_name_female, "Male": fake.first_name_male}.get(gender, fake.first_name)()
        last = fake.last_name()
        country = names[where[n]]
        rows.append([f"CUST-{n + 1:06d}", first, last, gender, f"{first}.{last}.{n + 1}@example.com".lower(),
                     rng.choice(PLACES[country][1]), country, FIRST_DAY + timedelta(days=int(joined[n]))])
    return rows, joined


def products(rng, fake):
    rows = []
    soup = BeautifulSoup((ROOT / "scraper" / "competitor_products.html").read_text(encoding="utf-8"), "html.parser")
    for table in soup.select("table.product-table"):
        for row in table.select("tbody tr"):
            cells = [cell.get_text(strip=True) for cell in row.select("td")]
            rows.append([cells[0], table["data-category"], float(cells[3])])

    names = list(CATEGORIES)
    share = np.array([CATEGORIES[c][0] for c in names])
    used = {row[0] for row in rows}
    while len(rows) < PRODUCTS:
        category = names[rng.choice(len(names), p=share / share.sum())]
        thing = rng.choice(list(THINGS[category]))
        low, high = THINGS[category][thing]
        name = f"{fake.last_name()} {thing} {rng.choice(SIZES)}".strip()
        if name not in used:
            used.add(name)
            rows.append([name, category, int(rng.uniform(low, high)) + 0.99])

    out = []
    for n, (name, category, price) in enumerate(rows):
        _, low, high = CATEGORIES[category]
        out.append([f"PROD-{n + 1:04d}", name, category, f"{price:.2f}", f"{price * (1 - rng.uniform(low, high)):.2f}"])
    return out


def orders(rng, joined):
    days = np.sort(rng.choice(DAYS, ORDERS, p=day_weights()))
    # A few people shop all the time, most now and then, and a third stop at some point.
    habit = rng.gamma(0.75, 1, CUSTOMERS) + 0.03
    start = np.maximum(joined, 0)
    last = np.where(rng.random(CUSTOMERS) < 0.35, start + rng.integers(0, DAYS, CUSTOMERS), DAYS)
    who = np.full(ORDERS, -1)
    while (missing := np.flatnonzero(who < 0)).size:
        guess = rng.choice(CUSTOMERS, missing.size, p=habit / habit.sum())
        fits = (joined[guess] <= days[missing]) & (last[guess] >= days[missing])
        who[missing[fits]] = guess[fits]
    rows = [[f"ORD-{n + 1:07d}", f"CUST-{who[n] + 1:06d}", FIRST_DAY + timedelta(days=int(days[n]))] for n in range(ORDERS)]
    return rows, days


def lines(rng, products, days):
    # Every order has at least one line; the other 100,000 fall where they may.
    of_order = np.sort(np.concatenate([np.arange(ORDERS), rng.integers(0, ORDERS, LINES - ORDERS)]))
    month = np.array([(FIRST_DAY + timedelta(days=int(d))).month - 1 for d in days])[of_order]
    price = np.array([float(p[3]) for p in products])
    # Some things sell far better than others, and cheap things sell more than dear ones.
    fame = np.minimum(rng.pareto(1.6, PRODUCTS) + 1, 12) / price ** 0.55
    season = np.array([SEASONS[p[2]] for p in products])
    which = np.empty(LINES, int)
    for m in range(12):
        here = np.flatnonzero(month == m)
        weight = fame * season[:, m]
        which[here] = rng.choice(PRODUCTS, here.size, p=weight / weight.sum())
    count = rng.choice([1, 2, 3, 4, 5], LINES, p=[0.62, 0.23, 0.09, 0.04, 0.02])
    # Up to 10% off on any day, and up to 25% on Black Friday weekend.
    sale = np.isin(days[of_order], [(BLACK_FRIDAY - FIRST_DAY).days + n for n in range(4)])
    paid = np.round(price[which] * (1 - rng.uniform(0, np.where(sale, 0.25, 0.10))), 2)
    return [[f"ITEM-{n + 1:08d}", f"ORD-{of_order[n] + 1:07d}", products[which[n]][0], count[n], f"{paid[n]:.2f}"] for n in range(LINES)]


def main():
    rng = np.random.default_rng(SEED)
    fake = Faker()
    fake.seed_instance(SEED)
    people, joined = customers(rng, fake)
    range_ = products(rng, fake)
    bought, days = orders(rng, joined)
    on_them = lines(rng, range_, days)
    write("customers", ["customer_id", "first_name", "last_name", "gender", "email", "city", "country", "registration_date"], people)
    write("products", ["product_id", "product_name", "category", "retail_price", "base_cost"], range_)
    write("orders", ["order_id", "customer_id", "order_date"], bought)
    write("order_items", ["order_item_id", "order_id", "product_id", "quantity", "unit_price"], on_them)
    print(f"Made {len(people):,} customers, {len(range_)} products, {len(bought):,} orders and {len(on_them):,} lines in data/")


if __name__ == "__main__":
    main()
