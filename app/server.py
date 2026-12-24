"""The website: a few JSON answers from the warehouse, and the built client."""

import gzip
import hashlib
import ipaddress
import json
import logging
import os
import threading
import time
from collections import defaultdict, deque
from pathlib import Path

import duckdb
from flask import Flask, abort, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException

from app import gemini
from app.questions import QUESTIONS
from app.safe_sql import NotAllowed, check
from app.warehouse import TooSlow, Warehouse

CLIENT = Path(__file__).resolve().parent.parent / "client" / "dist"
PAGES = {"", "takings", "prices", "customers", "ask", "how"}
log = logging.getLogger("shop")

HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; "
                               "font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; "
                               "base-uri 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}


class Limit:
    """At most `most` calls in `seconds` for each key."""

    def __init__(self, most, seconds):
        self.most, self.seconds, self.calls, self.lock = most, seconds, defaultdict(deque), threading.Lock()

    def allows(self, key):
        now = time.monotonic()
        with self.lock:
            if len(self.calls) > 5000:
                self.calls = defaultdict(deque, {k: c for k, c in self.calls.items() if c and now - c[-1] < self.seconds})
            calls = self.calls[key]
            while calls and now - calls[0] >= self.seconds:
                calls.popleft()
            if len(calls) >= self.most:
                return False
            calls.append(now)
            return True


def visitor():
    """Whose limit a request counts against.

    On Render the last address in X-Forwarded-For is one of its own, and changes between
    requests. Cloudflare sits in front of every Render service and sets CF-Connecting-IP
    itself, so a visitor can't choose it. Anywhere else that header is ignored.
    """
    found = os.environ.get("RENDER") and request.headers.get("CF-Connecting-IP")
    try:
        address = ipaddress.ip_address(found or request.remote_addr or "")
    except ValueError:
        return request.remote_addr or "?"
    if address.version == 6:
        # One home or office usually holds a whole /64.
        return str(address.ipv4_mapped or ipaddress.ip_network((address, 64), strict=False))
    return str(address)


def cents(value):
    return round(value * 100)


def store(shop):
    """Every product with its twelve months, in cents, so the page can add up any month exactly."""
    months = defaultdict(lambda: ([0] * 12, [0] * 12, [0] * 12))
    for row in shop.rows("select * from analytics.product_months"):
        units, revenue, profit = months[row["product_id"]]
        at = row["month_number"] - 1
        units[at], revenue[at], profit[at] = int(row["units"]), cents(row["revenue"]), cents(row["profit"])
    products = shop.rows("""
        select product_id as id, product_name as name, category, retail_price as price, base_cost as cost,
               competitor_name as rival, competitor_price as "rivalPrice", price_position as position, checked_on as checked
        from marts.dim_product order by product_id""")
    for product in products:
        product["units"], product["revenue"], product["profit"] = months[product["id"]]
    return {"products": products}


def takings(shop):
    return {
        "days": shop.rows("""select order_date as date, day_name as day, orders, units, revenue, profit,
                                    revenue_7_day_average as average from analytics.daily_revenue order by order_date"""),
        "months": shop.rows("select category, month_number as month, revenue from analytics.category_months order by 1, 2"),
    }


def customers(shop):
    return {
        "grid": shop.rows("""select recency, frequency, segment, count(*) as customers, sum(revenue) as revenue,
                                    round(avg(days_since_order)) as days, round(avg(orders), 1) as orders
                             from analytics.customer_value group by all order by 1, 2"""),
        "top": shop.rows("""select full_name as name, city, country, orders, revenue, average_order as average, segment,
                                   last_order_date as last from analytics.customer_value order by revenue desc, customer_id limit 15"""),
        "never": shop.rows("select count(*) as n from marts.dim_customer where orders = 0")[0]["n"],
    }


def describe(shop):
    """The tables a visitor may use, from the warehouse itself."""
    found = shop.rows("""select table_schema as layer, table_name as name, column_name as field, data_type as kind
                         from information_schema.columns where table_schema in ('marts', 'analytics')
                         order by table_schema, table_name, ordinal_position""")
    tables = defaultdict(list)
    for row in found:
        tables[f"{row['layer']}.{row['name']}"].append({"name": row["field"], "kind": row["kind"].lower()})
    return dict(tables)


def create_app(shop=None):
    shop = shop or Warehouse()
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
    app.json.sort_keys = False

    tables = describe(shop)
    schema = "\n".join(f"{name}({', '.join(c['name'] + ' ' + c['kind'] for c in columns)})" for name, columns in tables.items())
    ready = {}
    for name, value in {
        "store": store(shop),
        "takings": takings(shop),
        "customers": customers(shop),
        "how": {"tables": json.loads(shop.rows("select report from main.build")[0]["report"])},
        "ask": {"tables": tables, "ai": bool(gemini.KEY), "questions": [{"question": q, "sql": s.strip()} for q, s in QUESTIONS]},
    }.items():
        body = json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()
        ready[name] = (body, gzip.compress(body, 9, mtime=0), hashlib.sha256(body).hexdigest()[:20])

    limits_on = os.environ.get("RATE_LIMITS") != "off"
    queries, questions, questions_today = Limit(30, 60), Limit(12, 3600), Limit(300, 86400)
    one_at_a_time = threading.BoundedSemaphore(2)

    @app.after_request
    def secure(response):
        for name, value in HEADERS.items():
            response.headers.setdefault(name, value)
        response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error={404: "There's nothing at that address.", 413: "That's too long."}.get(error.code, error.name)), error.code

    @app.errorhandler(Exception)
    def broken(error):
        log.error("%s on %s", type(error).__name__, request.path, exc_info=error)
        return jsonify(error="Something broke on our side."), 500

    @app.get("/api/health")
    def health():
        return jsonify(ok=shop.rows("select count(*) = 366 as ok from analytics.daily_revenue")[0]["ok"])

    @app.get("/api/<any(store, takings, customers, how, ask):name>")
    def answer(name):
        body, small, tag = ready[name]
        response = app.response_class(mimetype="application/json")
        response.set_etag(tag)
        response.headers["Cache-Control"] = "no-cache"
        response.headers["Vary"] = "Accept-Encoding"
        if request.accept_encodings["gzip"]:
            response.data, response.headers["Content-Encoding"] = small, "gzip"
        else:
            response.data = body
        return response.make_conditional(request)

    @app.post("/api/ask")
    def ask():
        if not request.is_json:
            return jsonify(error="Send JSON."), 415
        sent = request.get_json(silent=True)
        question, sql = (sent.get("question"), sent.get("sql")) if isinstance(sent, dict) else (None, None)
        if not (isinstance(question, str) and question.strip()) and not isinstance(sql, str):
            return jsonify(error="Send a question or a query."), 400
        who = visitor()
        if limits_on and not queries.allows(who):
            return jsonify(error="That's a lot of queries. Wait a minute and try again."), 429

        note = None
        if not isinstance(sql, str):
            if not gemini.KEY:
                return jsonify(error="Questions in your own words are switched off on this site. Pick a ready question or write SQL."), 503
            if len(question) > 300:
                return jsonify(error="Keep the question under 300 characters."), 400
            if limits_on and not (questions.allows(who) and questions_today.allows("all")):
                return jsonify(error="No more questions for now. The ready ones and your own SQL still work."), 429
            try:
                sql, note = gemini.write_sql(question.strip(), schema)
            except gemini.Unavailable as error:
                log.warning("Gemini: %s", error)
                return jsonify(error="Gemini didn't answer. The ready questions and your own SQL still work."), 502
            if not sql.strip():
                return jsonify(error=note or "That can't be answered from these tables."), 422

        try:
            sql = check(sql, set(tables))
        except NotAllowed as reason:
            return jsonify(error=str(reason), sql=sql), 400
        if not one_at_a_time.acquire(timeout=6):
            return jsonify(error="Other people's queries are running. Try again in a moment.", sql=sql), 503
        began = time.perf_counter()
        try:
            result = shop.answer(sql)
        except TooSlow:
            return jsonify(error="Stopped after 5 seconds. Try a smaller query.", sql=sql), 400
        except duckdb.OutOfMemoryException:
            return jsonify(error="That needs more memory than this small server has.", sql=sql), 400
        except duckdb.Error as error:
            return jsonify(error=str(error).split("\n\n")[0].split("\nLINE")[0][:400], sql=sql), 400
        finally:
            one_at_a_time.release()
        return jsonify(sql=sql, note=note, ms=round((time.perf_counter() - began) * 1000), **result)

    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    def client(path):
        if path.startswith("api/"):
            abort(404)
        if path not in PAGES and (CLIENT / path).is_file():
            response = send_from_directory(CLIENT, path)
            hashed = path.startswith("assets/")
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if hashed else "public, max-age=3600"
            return response
        if not (CLIENT / "index.html").is_file():
            abort(404)
        response = send_from_directory(CLIENT, "index.html")
        response.headers["Cache-Control"] = "no-cache"
        return response, 200 if path in PAGES else 404

    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=int(os.environ.get("PORT", 5000)), threaded=True)
