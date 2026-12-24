"""Decides whether a query may run. The database is read-only as well, so this is the first lock of two."""

import sqlglot
from sqlglot import exp

LAYERS = {"marts", "analytics"}
LONGEST = 4000
# Functions sqlglot has no class for, that are useful and harmless.
EXTRA = {"monthname", "dayname", "isodow", "strftime", "printf", "format"}


class NotAllowed(Exception):
    pass


def check(sql, tables):
    """Returns the query, or raises NotAllowed with a reason to show. `tables` is a set of "layer.name"."""
    if not sql.strip():
        raise NotAllowed("There's no query to run.")
    if len(sql) > LONGEST:
        raise NotAllowed(f"That query is over {LONGEST:,} characters long.")
    try:
        statements = [s for s in sqlglot.parse(sql, dialect="duckdb") if s is not None]
    except sqlglot.errors.SqlglotError as error:
        where = getattr(error, "errors", None) or [{}]
        line = where[0].get("line")
        raise NotAllowed("That isn't SQL this page can read" + (f" (line {line})." if line else ".")) from None
    except RecursionError:
        raise NotAllowed("That query is nested too deeply.") from None
    if len(statements) != 1:
        raise NotAllowed("Only one query at a time.")
    query = statements[0]
    if not isinstance(query, exp.Query):
        raise NotAllowed("Only SELECT queries run here. Nothing in the warehouse can be changed.")

    named = {cte.alias_or_name.lower() for cte in query.find_all(exp.CTE)}
    for node in query.walk():
        if isinstance(node, (exp.DDL, exp.DML, exp.Command, exp.Into)) and not isinstance(node, exp.Query):
            raise NotAllowed("Only SELECT queries run here. Nothing in the warehouse can be changed.")
        if isinstance(node, exp.With) and node.args.get("recursive"):
            raise NotAllowed("Recursive queries are switched off.")
        if isinstance(node, exp.Table):
            if not isinstance(node.this, exp.Identifier):
                raise NotAllowed("Only tables can go after FROM, not functions.")
            name, layer = node.name.lower(), node.db.lower()
            if node.catalog or (layer and layer not in LAYERS) or (layer and f"{layer}.{name}" not in tables):
                raise NotAllowed(f"There's no table called {node.sql(dialect='duckdb')[:80]}.")
            if not layer and name not in named:
                owner = next((t for t in sorted(tables) if t.endswith(f".{name}")), None)
                raise NotAllowed(f"Write {owner} in full." if owner else f"There's no table called {node.name[:80]}.")
        if isinstance(node, exp.Anonymous) and node.name.lower() not in EXTRA:
            raise NotAllowed(f"The function {node.name[:40]} isn't available here.")
    return sql.strip().rstrip(";")
