import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useData } from "../data.ts";
import { sales, SHELVES, stock, type Pack } from "../packs.ts";
import { Shelves, type Spot } from "../Shelves.tsx";
import { Ticket } from "../Ticket.tsx";
import { Trouble } from "../bits.tsx";
import { about, count, money, MONTHS, percent, sum } from "../words.ts";

const EASE = [.7, 0, .2, 1] as const;
let opened = false; // The shutter only goes up once a visit.

/** The one thing worth knowing about these shelves. */
function lesson(packs: Pack[], month: number | null) {
  const each = SHELVES.flat().map((category) => {
    const s = packs.filter((p) => p.category === category).map((p) => sales(p, month));
    const revenue = sum(s.map((x) => x.revenue));
    return { category, revenue, kept: percent(sum(s.map((x) => x.profit)), revenue) };
  });
  const biggest = each.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const best = each.reduce((a, b) => (b.kept > a.kept ? b : a));
  return `${biggest.category} took the most, but keeps only ${biggest.kept} cents of each dollar. ${best.category} keeps ${best.kept}.`;
}

function Key() {
  return (
    <svg className="key" viewBox="0 0 250 150" role="img" aria-label="How to read a pack: its width is what it sold for, its height is the share the shop kept, so its area is the profit.">
      <rect x="28" y="22" width="112" height="84" className="key-pack" />
      <text x="84" y="60" className="key-in">Area is</text><text x="84" y="80" className="key-in">profit</text>
      <path className="key-line" d="M28 120h112M28 115v10M140 115v10M154 22v84M149 22h10M149 106h10" />
      <text x="84" y="142" textAnchor="middle">Wider sold for more</text>
      <text x="166" y="60">Taller kept</text><text x="166" y="77">more of it</text>
    </svg>
  );
}

export function Store() {
  const { data, failed, again } = useData("store");
  const still = useReducedMotion();
  const packs = useMemo(() => (data ? stock(data.products) : []), [data]);
  const [month, setMonth] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [table, setTable] = useState(false);
  const [up, setUp] = useState(opened);
  const shelves = useRef<HTMLElement>(null);

  useEffect(() => { if (data) { const t = setTimeout(() => { opened = true; setUp(true); }, opened ? 0 : 250); return () => clearTimeout(t); } }, [data]);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => (month === 11 ? (setMonth(null), setPlaying(false)) : setMonth(month === null ? 0 : month + 1)), month === null ? 300 : 1500);
    return () => clearTimeout(t);
  }, [playing, month]);

  const monthly = useMemo(() => Array.from({ length: 12 }, (_, m) => sum(packs.map((p) => p.revenue[m])) / 100), [packs]);
  const total = useMemo(() => {
    const s = packs.map((p) => sales(p, month));
    return { revenue: sum(s.map((x) => x.revenue)), profit: sum(s.map((x) => x.profit)), units: sum(s.map((x) => x.units)) };
  }, [packs, month]);
  const words = search.trim().toLowerCase();
  const found = packs.filter((p) => !words || p.name.toLowerCase().includes(words) || p.category.toLowerCase().includes(words));
  const pick = (m: number | null) => { setPlaying(false); setMonth(m); };

  return (
    <>
      <section className="opening wide">
        <div>
          <h1>A year of sales, on four shelves</h1>
          <p>Every pack is one of the 500 products a made-up shop sold in 2024. Pick a month and watch the shelves fill up or run low.</p>
        </div>
        <Key />
      </section>

      {failed ? <Trouble again={again} /> : (
        <section className="shop wide" ref={shelves} aria-label="The shop">
          <div className="counter">
            <p className="till" aria-live={playing ? "off" : "polite"}>
              <strong>{month === null ? "All of 2024" : MONTHS[month]}</strong>{" "}
              {data ? <>took {about(total.revenue)} and kept {about(total.profit)}.</> : "is being counted."}
            </p>
            <div className="finds">
              <label className="search"><span className="unseen">Find a product</span>
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a product" maxLength={60} />
              </label>
              <button onClick={() => setTable(!table)} aria-pressed={table}>{table ? "Show the shelves" : "Show a table"}</button>
            </div>
          </div>

          <div className="months">
            <button className="play" onClick={() => { if (!playing) setMonth(null); setPlaying(!playing); }}>
              <svg viewBox="0 0 20 20" aria-hidden="true">{playing ? <path d="M4 3h4v14H4zM12 3h4v14h-4z" /> : <path d="M5 2.5v15L17 10z" />}</svg>
              {playing ? "Stop" : "Play the year"}
            </button>
            <fieldset>
              <legend className="unseen">Which month to show</legend>
              {[null, ...MONTHS.keys()].map((m) => (
                <label key={m ?? "year"} data-on={m === month || undefined}>
                  <input type="radio" name="month" checked={m === month} onChange={() => pick(m)} />
                  {m !== null && <i style={{ height: `${data ? (26 * monthly[m]) / Math.max(...monthly) : 0}px` }} aria-hidden="true" />}
                  <span aria-hidden="true">{m === null ? "2024" : MONTHS[m].slice(0, 3)}</span><span className="unseen">{m === null ? "The whole year" : MONTHS[m]}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <p className="lesson">{data ? (words ? `${count(found.length)} of 500 products match.` : lesson(packs, month)) : "\u00a0"}</p>

          {table ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Products as a table">
              <table>
                <thead><tr><th>Product</th><th>Category</th><th className="n">Sold</th><th className="n">Taken</th><th className="n">Kept</th><th className="n">Margin</th></tr></thead>
                <tbody>
                  {found.map((p) => ({ p, s: sales(p, month) })).sort((a, b) => b.s.revenue - a.s.revenue).slice(0, 100).map(({ p, s }) => (
                    <tr key={p.id}><td><button className="link" onClick={(e) => setSpot({ pack: p, from: e.currentTarget.getBoundingClientRect() })}>{p.name}</button></td><td>{p.category}</td><td className="n">{count(s.units)}</td><td className="n">{money(s.revenue)}</td><td className="n">{money(s.profit)}</td><td className="n">{percent(s.profit, s.revenue)}%</td></tr>
                  ))}
                </tbody>
              </table>
              {found.length > 100 && <p className="small">The 100 best sellers of {count(found.length)}. Search to find the rest.</p>}
            </div>
          ) : (
            <div className="bay">
              <Shelves packs={packs} month={month} search={search} ready={up} onOpen={(s) => { setPlaying(false); setSpot(s); }} away={spot?.pack.id ?? null} />
              <AnimatePresence>
                {!up && (
                  <motion.div className="shutter" key="shutter" exit={still ? { opacity: 0 } : { y: "-101%" }} transition={{ duration: still ? .01 : .95, ease: EASE }}>
                    <p>{data ? "Open" : "Opening"}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          {!table && <p className="swipe small">Swipe sideways to walk along the shelves. Tap a pack to pick it up.</p>}
        </section>
      )}
      {spot && <Ticket spot={spot} month={month} onClose={() => setSpot(null)} />}
    </>
  );
}
