# Retail Analytics

A year of sales from a made-up shop, drawn as the shop's own shelves. Every pack is a product: the wider it is, the more it sold for; the taller it is, the more of that the shop kept. Pick a month and the shelves fill up or run low.

**Live:** https://retail-analytics-ay8l.onrender.com (the free server sleeps when nobody visits, so the first page can take a minute)

![The front page: four shelves filled with 500 patterned packs](docs/shelves.jpg)

## What it shows

- **Shelves.** All 500 products at once, for the year or any month. Pick a pack up to see its price ticket.
- **Takings.** Every day of the year, the busy weekday, and the season of each category.
- **Prices.** 43 products compared with a competitor's prices.
- **Customers.** Who buys often, who has stopped coming, and what each group is worth.
- **Ask.** Eight ready questions, or your own SQL. With a Gemini key you can also ask in plain words.
- **How it works.** Every table, what it is made from, and how many tests it passed.

![Customers, grouped by how often and how recently they bought](docs/customers.jpg)

## How it works

```
etl/generate.py ─┐
                 ├─ raw ─ staging ─ marts ─ analytics ─ data/shop.duckdb ─ Flask ─ React
scraper/ ────────┘        └────────── dbt ──────────┘
```

| Part | What it does |
| --- | --- |
| `etl/generate.py` | Invents 10,000 customers, 500 products and 50,000 orders. The seed is fixed, so every build gives the same shop |
| `scraper/` | Reads competitor prices from a saved web page with BeautifulSoup |
| `etl/load.py` | Loads the files as they are, into DuckDB or Snowflake, and counts every row in |
| `dbt_project/` | 15 dbt models in three layers, around a star schema: `fct_sales` with customers, products and dates |
| `app/` | Flask. Reads a finished copy of the warehouse and nothing else |
| `client/` | React 19, Vite and Framer Motion. The shelves are drawn on a canvas |

The build runs 62 tests on the data. One of them checks that every total still matches the raw files to the cent.

## Letting strangers write SQL

- Each query is parsed with sqlglot before it runs. Only one `SELECT` is allowed, and only from the `marts` and `analytics` layers. Functions that read files or settings are refused.
- If that check ever missed something, the database would still refuse: it is opened read-only, with no way to reach the disk or the internet, and its settings are locked.
- A query stops after 5 seconds or 200 rows, and each visitor can only ask so often.
- SQL written by Gemini goes through the same checks.
- Email addresses stay in the staging layer. The copy the website reads doesn't have them.

## Run it

You need Python 3.12 and Node 24. There is no database to install.

```bash
pip install -r requirements-build.txt
python etl/build.py
cd client && npm ci && npm run build && cd ..
python -m app.server
```

Open http://localhost:5000. The second line builds and tests the warehouse, and takes about a minute the first time.

With Docker: `docker build -t shop . && docker run -p 5000:5000 shop`

Run the tests with `python -m pytest`.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PORT` | `5000` | Port to listen on |
| `GEMINI_API_KEY` | | Turns on questions in plain words |
| `GEMINI_MODEL` | `gemini-flash-latest` | Which Gemini model writes the SQL |
| `RATE_LIMITS` | | `off` turns the limits off, for tests only |

## Snowflake

The same models are written for Snowflake.

1. Run `etl/snowflake.sql` once. It makes the warehouse, the database and two roles: one that loads, one that can only read.
2. `pip install dbt-snowflake`, then set `SNOWFLAKE_ACCOUNT`, `SNOWFLAKE_USER` and `SNOWFLAKE_PASSWORD`.
3. `python etl/load.py snowflake`
4. `cd dbt_project && dbt deps --profiles-dir . && dbt build --target snowflake --profiles-dir .`

The first version ran on Snowflake. For this version, the compiled SQL has been checked against Snowflake's grammar, but it hasn't been run on an account yet. The website reads DuckDB.

## About

Built by Rana Muhammad Talha Majid. The first version was a course project at UET Taxila with Muhammad Ibtasam Ali and Ahmed Muneer. `report/` and `Grand Assignment.docx` describe that version.
