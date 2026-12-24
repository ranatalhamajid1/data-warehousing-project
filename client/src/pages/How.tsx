import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Trouble } from "../bits.tsx";
import { useData, type Table } from "../data.ts";
import { count, sum } from "../words.ts";

const LAYERS = [
  ["raw", "Raw", "The files exactly as they came, with every row counted in."],
  ["staging", "Staging", "Tidy names and types. Email addresses stop here."],
  ["marts", "Marts", "One table of sales, with customers, products and dates around it."],
  ["analytics", "Analytics", "Answers worked out in advance. These pages read them."],
] as const;
const id = (t: Table) => `${t.layer}.${t.name}`;

/** Everything a table is made from, and everything made from it. */
function family(tables: Table[], start: string) {
  const found = new Set([start]);
  const up = (name: string) => tables.find((t) => id(t) === name)?.from.forEach((f) => { if (!found.has(f)) { found.add(f); up(f); } });
  const down = (name: string) => tables.filter((t) => t.from.includes(name)).forEach((t) => { if (!found.has(id(t))) { found.add(id(t)); down(id(t)); } });
  up(start); down(start);
  return found;
}

function Flow({ tables }: { tables: Table[] }) {
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef<Record<string, HTMLElement | null>>({});
  const [lines, setLines] = useState<{ from: string; to: string; d: string }[]>([]);
  const [on, setOn] = useState<string | null>(null);
  const kin = useMemo(() => (on ? family(tables, on) : null), [on, tables]);
  useLayoutEffect(() => {
    const draw = () => {
      const at = box.current!.getBoundingClientRect();
      const flat = at.width > 820;
      setLines(!flat ? [] : tables.flatMap((t) => t.from.map((from) => {
        const a = cards.current[from]!.getBoundingClientRect(), b = cards.current[id(t)]!.getBoundingClientRect();
        const same = a.left === b.left;
        const x1 = (same ? a.left : a.right) - at.left, y1 = a.top + a.height / 2 - at.top, x2 = b.left - at.left, y2 = b.top + b.height / 2 - at.top, bend = same ? -26 : Math.min(60, (x2 - x1) / 2);
        return { from, to: id(t), d: `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 + (same ? bend : -bend)} ${y2} ${x2} ${y2}` };
      })));
    };
    const watch = new ResizeObserver(draw);
    watch.observe(box.current!);
    document.fonts.ready.then(() => box.current && draw());
    return () => watch.disconnect();
  }, [tables]);
  return (
    <div className="flow" ref={box}>
      <svg aria-hidden="true">{lines.map((l) => <path key={l.from + l.to} d={l.d} data-on={(kin?.has(l.from) && kin.has(l.to)) || undefined} data-off={(kin && !(kin.has(l.from) && kin.has(l.to))) || undefined} />)}</svg>
      {LAYERS.map(([layer, name, about]) => (
        <section key={layer} data-layer={layer}>
          <h2>{name}</h2><p>{about}</p>
          <ul>{tables.filter((t) => t.layer === layer).map((t) => (
            <li key={t.name} ref={(el) => { cards.current[id(t)] = el; }} data-off={(kin && !kin.has(id(t))) || undefined}>
              <button aria-pressed={on === id(t)} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(id(t))} onPointerLeave={(e) => e.pointerType === "mouse" && setOn(null)} onFocus={() => setOn(id(t))} onBlur={() => setOn(null)}>
                <strong>{t.name}</strong><span>{count(t.rows)} rows</span><span>{t.passed === t.tests ? `${t.tests} ${t.tests === 1 ? "test" : "tests"} passed` : `${t.tests - t.passed} of ${t.tests} tests failed`}</span><small>{t.about}</small>
              </button>
            </li>
          ))}</ul>
        </section>
      ))}
    </div>
  );
}

export default function How() {
  const { data, failed, again } = useData("how");
  if (failed) return <Trouble again={again} />;
  const tables = data?.tables ?? [];
  const tests = sum(tables.map((t) => t.tests)), passed = sum(tables.map((t) => t.passed));
  return (
    <div className="page wide" aria-busy={!data}>
      <h1>From five files to one shelf</h1>
      <p className="lead">dbt turns raw files into the tables behind these pages. {data && `When this copy was built, ${passed === tests ? `all ${tests}` : `${passed} of ${tests}`} tests on the data passed, including one that checks every total against the raw files to the cent.`} Point at a table, or tap it, to see what it's made from.</p>
      {data && <Flow tables={tables} />}
      <div className="notes">
        <section><h2>The shop is made up, on purpose</h2><p>A Python script invents 10,000 customers, 500 products and 50,000 orders. It uses the same seed every time, so every build gives the same shop. Toys sell before Christmas, garden things in spring, and Black Friday is Black Friday.</p></section>
        <section><h2>One set of models, two warehouses</h2><p>The same dbt models are written for DuckDB, which is a single file and free, and for Snowflake. This site runs on DuckDB.</p></section>
        <section><h2>Your SQL can't break anything</h2><p>A query is read and checked before it runs: one SELECT, and only from the last two layers. The file is opened for reading only, with no way out to the internet or the disk, and the copy on this server has no email addresses in it.</p></section>
      </div>
    </div>
  );
}
