import { useMemo, useState } from "react";
import { Trouble } from "../bits.tsx";
import { useData, type Segment } from "../data.ts";
import { about, count, day, money, percent, price, sum } from "../words.ts";

const KINDS: { name: Segment; about: string }[] = [
  { name: "Regulars", about: "Buy often, and bought lately." },
  { name: "Regulars we are losing", about: "Used to buy often, then stopped." },
  { name: "Now and then", about: "Somewhere in the middle." },
  { name: "New faces", about: "Bought lately, but only once or a few times." },
  { name: "Gone", about: "Bought a little, a long time ago." },
];
const EACH = 10;

/** The same scatter every time: one spot for each dot, spread evenly in a round heap. */
const spots = (n: number, spread: number) => Array.from({ length: n }, (_, i) => {
  const r = Math.sqrt(i + .5) * spread, a = i * 2.39996;
  return [r * Math.cos(a), r * Math.sin(a)];
});

export default function Customers() {
  const { data, failed, again } = useData("customers");
  const [on, setOn] = useState<Segment | null>(null);
  const kinds = useMemo(() => KINDS.map((k) => {
    const cells = data?.grid.filter((c) => c.segment === k.name) ?? [];
    return { ...k, customers: sum(cells.map((c) => c.customers)), revenue: sum(cells.map((c) => c.revenue)) };
  }), [data]);
  if (failed) return <Trouble again={again} />;
  if (!data) return <div className="page wide" aria-busy="true"><h1>Who shops here</h1></div>;
  const people = sum(kinds.map((k) => k.customers)), revenue = sum(kinds.map((k) => k.revenue));
  const [regulars, losing] = kinds;
  const days = (r: number) => { const cells = data.grid.filter((c) => c.recency === r); return Math.round(sum(cells.map((c) => c.days * c.customers)) / sum(cells.map((c) => c.customers))); };
  return (
    <div className="page wide">
      <h1>A quarter of the customers bring in {percent(regulars.revenue, revenue)}% of the money</h1>
      <p className="lead">{count(regulars.customers)} regulars spent {about(regulars.revenue)}. The {count(losing.customers)} regulars who have stopped coming spent {about(losing.revenue)} before they left, so they are the ones to win back.</p>
      <div className="people">
        <figure>
          <figcaption>Each dot is {EACH} customers. They stand further right the more recently they bought, and higher the more often.</figcaption>
          <svg viewBox="0 0 560 540" className="heaps" role="img" aria-label={`Customers by how recently and how often they bought. ${kinds.map((k) => `${k.name}: ${count(k.customers)}`).join(". ")}.`}>
            {data.grid.map((c) => {
              const x = 60 + (c.recency - 1) * 100 + 50, y = (5 - c.frequency) * 96 + 48;
              return (
                <g key={`${c.recency}${c.frequency}`} data-kind={c.segment} data-off={(on && on !== c.segment) || undefined} onPointerEnter={() => setOn(c.segment)} onPointerLeave={() => setOn(null)}>
                  <rect x={x - 49} y={y - 47} width="98" height="94" />
                  {spots(Math.max(1, Math.round(c.customers / EACH)), 4.7).map(([dx, dy], i) => <circle key={i} cx={x + dx} cy={y + dy} r="3.5" style={{ animationDelay: `${((c.recency + 5 - c.frequency) * 70 + i * 6)}ms` }} />)}
                </g>
              );
            })}
            {[1, 2, 3, 4, 5].map((r) => <text key={r} x={60 + (r - 1) * 100 + 50} y="502" textAnchor="middle">{days(r)} days ago</text>)}
            <text x="310" y="530" textAnchor="middle" className="axis">Last bought, on average</text>
            <text transform="translate(26 240) rotate(-90)" textAnchor="middle" className="axis">Bought more often</text>
            <path d="M44 440V48m-6 9l6-9 6 9" className="axis-line" />
          </svg>
        </figure>
        <ul className="kinds">
          {kinds.map((k) => (
            <li key={k.name} data-kind={k.name} data-off={(on && on !== k.name) || undefined} onPointerEnter={() => setOn(k.name)} onPointerLeave={() => setOn(null)}>
              <h2><i />{k.name}</h2>
              <p>{k.about}</p>
              <dl>
                <div><dt>Customers</dt><dd><span style={{ width: `${percent(k.customers, people) * .72}%` }} />{percent(k.customers, people)}%</dd></div>
                <div><dt>Money</dt><dd><span style={{ width: `${percent(k.revenue, revenue) * .72}%` }} />{percent(k.revenue, revenue)}%</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
      <p className="small">Another {count(data.never)} people signed up and never bought anything. They aren't in the picture.</p>
      <section>
        <h2>The 15 who spent the most</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Customers who spent the most">
          <table>
            <thead><tr><th>Customer</th><th>From</th><th className="n">Orders</th><th className="n">Spent</th><th className="n">Per order</th><th>Last bought</th></tr></thead>
            <tbody>{data.top.map((c, n) => <tr key={n}><td>{c.name}</td><td>{c.city}, {c.country}</td><td className="n">{c.orders}</td><td className="n">{money(c.revenue)}</td><td className="n">{price(c.average)}</td><td>{day(c.last)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
