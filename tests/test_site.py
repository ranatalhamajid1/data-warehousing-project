import json
import time

import duckdb
import pytest

from app import gemini
from app.questions import QUESTIONS
from app.warehouse import TooSlow


def ask(site, **body):
    return site.post("/api/ask", json=body)


@pytest.mark.parametrize("name", ["store", "takings", "customers", "how", "ask"])
def test_answers_come_from_the_warehouse_and_are_kept_by_the_browser(site, name):
    first = site.get(f"/api/{name}", headers={"Accept-Encoding": "gzip"})
    assert first.status_code == 200 and first.headers["Content-Encoding"] == "gzip"
    assert json.loads(site.get(f"/api/{name}").data)
    again = site.get(f"/api/{name}", headers={"If-None-Match": first.headers["ETag"]})
    assert again.status_code == 304


def test_the_shelves_add_up(site, shop):
    products = site.get("/api/store").json["products"]
    assert len(products) == 500
    cents = sum(sum(p["revenue"]) for p in products)
    assert cents == round(shop.rows("select sum(revenue) as r from marts.fct_sales")[0]["r"] * 100)


@pytest.mark.parametrize("question, sql", QUESTIONS)
def test_every_ready_question_has_an_answer(site, question, sql):
    answer = ask(site, sql=sql)
    assert answer.status_code == 200, answer.json
    assert answer.json["rows"], question


def test_at_most_200_rows(site):
    answer = ask(site, sql="select * from marts.fct_sales").json
    assert len(answer["rows"]) == 200 and answer["more"] is True


@pytest.mark.parametrize("sql", ["delete from marts.fct_sales", "select nothing from marts.fct_sales", "select 1/", "select error('no')"])
def test_a_bad_query_gets_a_reason(site, sql):
    answer = ask(site, sql=sql)
    assert answer.status_code == 400 and answer.json["error"] and "Traceback" not in answer.json["error"]


@pytest.mark.parametrize("body", ["", "[]", "null", "{}", '{"sql": 5}', '{"question": " "}', "{"])
def test_odd_requests_are_refused(site, body):
    assert site.post("/api/ask", data=body, content_type="application/json").status_code == 400


def test_only_json_and_only_so_much(site):
    assert site.post("/api/ask", data="sql=select 1").status_code == 415
    assert site.post("/api/ask", data='{"sql": "' + "x" * 20_000 + '"}', content_type="application/json").status_code == 413


# If a query ever got past the first lock, the warehouse itself has to hold.
@pytest.mark.parametrize("sql", [
    "delete from marts.fct_sales", "create table marts.x as select 1", "select * from read_text('app/server.py')",
    "attach 'other.duckdb'", "set memory_limit = '9GB'", "set enable_external_access = true", "copy (select 1) to 'x.csv'", "install httpfs",
])
def test_the_warehouse_refuses_on_its_own(shop, sql):
    with pytest.raises(duckdb.Error):
        shop.answer(sql)


def test_every_lock_is_on(shop):
    now = {r["name"]: r["value"] for r in shop.rows("select name, value from duckdb_settings()")}
    for name in ("enable_external_access", "autoinstall_known_extensions", "autoload_known_extensions", "allow_community_extensions"):
        assert now[name] == "false", name
    assert now["lock_configuration"] == "true"
    assert now["temp_directory"] in ("", None)
    assert now["threads"] == "2"


def test_a_slow_query_is_stopped_and_the_next_one_works(shop):
    began = time.monotonic()
    with pytest.raises((TooSlow, duckdb.OutOfMemoryException)):
        shop.answer("select sum(a.revenue * b.revenue * sin(c.revenue)) from marts.fct_sales a, marts.fct_sales b, marts.fct_sales c", seconds=1)
    assert time.monotonic() - began < 4
    assert shop.answer("select 1 as n")["rows"] == [[1]]


def test_a_visitor_can_only_ask_so_fast(busy_site):
    answers = [ask(busy_site, sql="select 1").status_code for _ in range(31)]
    assert answers == [200] * 30 + [429]


def test_each_visitor_has_their_own_limit_on_render(busy_site, monkeypatch):
    def last_of(times, address, **more):
        for _ in range(times):
            status = busy_site.post("/api/ask", json={"sql": "select 1"}, headers={"CF-Connecting-IP": address, **more}).status_code
        return status

    monkeypatch.setenv("RENDER", "true")
    assert last_of(30, "203.0.113.1") == 200
    assert last_of(1, "203.0.113.1", **{"X-Forwarded-For": "198.51.100.7"}) == 429
    assert last_of(1, "203.0.113.2") == 200
    # The same home, using another of its IPv6 addresses.
    assert last_of(30, "2001:db8:1:2::1") == 200
    assert last_of(1, "2001:db8:1:2::ffff") == 429


def test_a_visitor_cannot_choose_an_address_elsewhere(busy_site, monkeypatch):
    monkeypatch.delenv("RENDER", raising=False)
    answers = [busy_site.post("/api/ask", json={"sql": "select 1"}, headers={"CF-Connecting-IP": f"203.0.113.{n}"}).status_code for n in range(31)]
    assert answers[-1] == 429


def test_safety_headers_are_on_every_kind_of_answer(site):
    for answer in (site.get("/api/health"), site.get("/api/nothing"), ask(site, sql="drop")):
        assert "default-src 'none'" in answer.headers["Content-Security-Policy"]
        assert answer.headers["X-Content-Type-Options"] == "nosniff"


def test_no_way_out_of_the_client_folder(site):
    for path in ("/../app/server.py", "/..%2f..%2fapp%2fserver.py", "/%2e%2e/requirements.txt", "/assets/../../../requirements.txt"):
        answer = site.get(path)
        assert answer.status_code == 404
        assert b"create_app" not in answer.data and b"gunicorn" not in answer.data


def test_own_words_are_off_without_a_key(site, monkeypatch):
    monkeypatch.setattr(gemini, "KEY", "")
    assert ask(site, question="Best toy?").status_code == 503


def test_what_gemini_writes_is_checked_like_anything_else(site, monkeypatch):
    monkeypatch.setattr(gemini, "KEY", "test")
    for written, status in (("select count(*) as n from marts.dim_product", 200), ("drop table marts.dim_product", 400), ("", 422)):
        monkeypatch.setattr(gemini, "write_sql", lambda question, schema, sql=written: (sql, "A note."))
        assert ask(site, question="How many?").status_code == status


def test_gemini_being_down_is_said_plainly(site, monkeypatch):
    monkeypatch.setattr(gemini, "KEY", "secret-key")
    monkeypatch.setattr(gemini.urllib.request, "urlopen", lambda *a, **k: (_ for _ in ()).throw(TimeoutError("secret-key")))
    answer = ask(site, question="How many?")
    assert answer.status_code == 502 and "secret-key" not in answer.get_data(as_text=True)
