import { useMemo, useRef, useState } from "react";
import { Trouble } from "../bits.tsx";
import { useData, type Day } from "../data.ts";
import { SHELVES } from "../packs.ts";
import { useWidth } from "../useWidth.ts";
import { about, count, day, money, MONTHS, percent, short, sum } from "../words.ts";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const NAMES: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

function Year({ days }: { days: Day[] }) {
  const [box, width] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const best = days.reduce((a, d, n) => (d.revenue > days[a].revenue ? n : a), 0);
  const left = width > 600 ? 52 : 40, tall = width > 600 ? 340 : 240, top = 26, base = tall - 28;
  const most = 150_000;
  const x = (n: number) => left + (n * (width - left)) / days.length;
  const y = (v: number) => base - ((base - top) * v) / most;
  const step = (width - left) / days.length;
  const shown = days[at ?? best];
  const line = days.map((d, n) => `${n ? "L" : "M"}${(x(n) + step / 2).toFixed(1)} ${y(d.average).toFixed(1)}`).join("");
  const move = (clientX: number) => setAt(Math.min(days.length - 1, Math.max(0, Math.floor((clientX - box.current!.getBoundingClientRect().left - left) / step))));
  return (
    <figure className="chart">
      <figcaption>
        <p className="reading" aria-live={at === null ? "off" : "polite"}><strong>{NAMES[shown.day]} {day(shown.date)}</strong> took {money(shown.revenue)} from {count(shown.orders)} orders{at === null ? ", the most of any day" : ""}.</p>
        <p className="keys"><i className="k-bar" />One day <i className="k-line" />Average of the last 7 days</p>
      </figcaption>
      <div ref={box} className="plot" tabIndex={0} role="slider" aria-label="Day of the year" aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={(at ?? best) + 1}
        aria-valuetext={`${NAMES[shown.day]} ${day(shown.date)}, ${money(shown.revenue)}`}
        onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowDown: -7, ArrowRight: 1, ArrowUp: 7, Home: -999, End: 999 }[e.key];
          if (by) { e.preventDefault(); setAt((n) => Math.min(days.length - 1, Math.max(0, (n ?? best) + by))); }
        }}>
        {width > 0 && (
          <svg width={width} height={tall} aria-hidden="true">
            {[0, 50_000, 100_000, 150_000].map((v) => <g key={v}><line x1={left} x2={width} y1={y(v)} y2={y(v)} className={v ? "grid" : "base"} /><text x={left - 8} y={y(v) + 5} textAnchor="end">{short(v)}</text></g>)}
            <g className="days">{days.map((d, n) => <rect key={d.date} x={x(n)} y={y(d.revenue)} width={Math.max(step - (step > 2.4 ? .8 : .3), .5)} height={base - y(d.revenue)} data-on={n === (at ?? best) || undefined} style={{ animationDelay: `${n * 1.8}ms` }} />)}</g>
            <path d={line} className="average" pathLength={1} />
            {MONTHS.map((m, n) => { const start = days.findIndex((d) => +d.date.slice(5, 7) === n + 1); return <text key={m} x={x(start + 15)} y={tall - 7} textAnchor="middle">{width > 600 ? m.slice(0, 3) : m[0]}</text>; })}
          </svg>
        )}
      </div>
    </figure>
  );
}

function Seasons({ months }: { months: { category: string; month: number; revenue: number }[] }) {
  const all = SHELVES.flat().map((category) => {
    const list = months.filter((m) => m.category === category).map((m) => m.revenue);
    const usual = sum(list) / 12;
    const top = list.indexOf(Math.max(...list));
    return { category, list: list.map((v) => v / usual), top, times: list[top] / usual };
  }).sort((a, b) => b.times - a.times);
  return (
    <ul className="seasons">
      {all.map(({ category, list, top, times }) => (
        <li key={category}>
          <h3>{category}</h3>
          <p>{MONTHS[top]}, {times.toFixed(1)} times its average</p>
          <svg viewBox="0 0 240 78" role="img" aria-label={`${category}: ${list.map((v, n) => `${MONTHS[n]} ${v.toFixed(1)}`).join(", ")} times its average month`}>
            <line x1="0" x2="240" y1={76 - 76 / 3} y2={76 - 76 / 3} className="grid" />
            {list.map((v, n) => <rect key={n} x={n * 20 + 1} width="18" y={76 - (v * 76) / 3} height={(v * 76) / 3} data-on={n === top || undefined}><title>{`${MONTHS[n]}: ${v.toFixed(2)} times its average`}</title></rect>)}
          </svg>
        </li>
      ))}
    </ul>
  );
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six"];
/** 3.88 becomes "almost four days". */
function roughly(n: number) {
  const near = Math.round(n);
  return `${Math.abs(n - near) < .05 ? "" : n < near ? "almost " : "over "}${NUMBERS[near] ?? near} days`;
}

export default function Takings() {
  const { data, failed, again } = useData("takings");
  const table = useRef<HTMLDetailsElement>(null);
  const facts = useMemo(() => {
    if (!data) return null;
    const usual = sum(data.days.map((d) => d.revenue)) / data.days.length;
    const best = data.days.reduce((a, b) => (b.revenue > a.revenue ? b : a));
    const week = WEEK.map((name) => { const list = data.days.filter((d) => d.day === name); return { name, revenue: sum(list.map((d) => d.revenue)) / list.length }; });
    const times = roughly(best.revenue / usual);
    const by = [...week].sort((a, b) => b.revenue - a.revenue);
    const months = MONTHS.map((name, n) => { const list = data.days.filter((d) => +d.date.slice(5, 7) === n + 1); return { name, revenue: sum(list.map((d) => d.revenue)), orders: sum(list.map((d) => d.orders)), profit: sum(list.map((d) => d.profit)) }; });
    return { usual, best, times, week, most: by[0], least: by[6], months, late: percent(months[10].revenue + months[11].revenue, sum(months.map((m) => m.revenue))) };
  }, [data]);
  if (failed) return <Trouble again={again} />;
  if (!data || !facts) return <div className="page wide" aria-busy="true"><h1>What the shop took</h1></div>;
  return (
    <div className="page wide">
      <h1>One Friday did the work of {facts.times}</h1>
      <p className="lead">Black Friday, {day(facts.best.date)}, took {about(facts.best.revenue)}. The average day took {about(facts.usual)}. November and December together made {facts.late}% of the year.</p>
      <Year days={data.days} />
      <details ref={table}><summary>See the months as a table</summary>
        <div className="table-wrap"><table>
          <thead><tr><th>Month</th><th className="n">Orders</th><th className="n">Taken</th><th className="n">Kept</th></tr></thead>
          <tbody>{facts.months.map((m) => <tr key={m.name}><td>{m.name}</td><td className="n">{count(m.orders)}</td><td className="n">{money(m.revenue)}</td><td className="n">{money(m.profit)}</td></tr>)}</tbody>
        </table></div>
      </details>

      <section className="split">
        <div>
          <h2>{NAMES[facts.most.name]} is the busy day</h2>
          <p>An average {NAMES[facts.most.name]} takes {percent(facts.most.revenue - facts.least.revenue, facts.least.revenue)}% more than an average {NAMES[facts.least.name]}.</p>
        </div>
        <ol className="week">{facts.week.map((d) => <li key={d.name} data-on={d === facts.most || undefined}><span>{NAMES[d.name]}</span><i style={{ width: `calc((100% - 12.8rem) * ${(d.revenue / facts.most.revenue).toFixed(4)})` }} /><b>{money(d.revenue)}</b></li>)}</ol>
      </section>

      <section>
        <h2>Every category has its own season</h2>
        <p>Each bar is a month, January to December. The line marks that category's average month.</p>
        <Seasons months={data.months} />
      </section>
    </div>
  );
}
