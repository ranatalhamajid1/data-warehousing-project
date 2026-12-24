import { motion, useReducedMotion } from "framer-motion";
import { useMemo, useState } from "react";
import { Trouble } from "../bits.tsx";
import { useData, type Product } from "../data.ts";
import { about, count, price, sum } from "../words.ts";

const KINDS = ["All", "Dearer", "Same", "Cheaper"] as const;
const gap = (p: Product) => (100 * (p.price - p.rivalPrice!)) / p.rivalPrice!;
const WIDEST = 22;

export default function Prices() {
  const { data, failed, again } = useData("store");
  const still = useReducedMotion();
  const [kind, setKind] = useState<(typeof KINDS)[number]>("All");
  const compared = useMemo(() => (data?.products ?? []).filter((p) => p.rivalPrice).sort((a, b) => gap(b) - gap(a)), [data]);
  if (failed) return <Trouble again={again} />;
  if (!data) return <div className="page wide" aria-busy="true"><h1>Prices next door</h1></div>;
  const of = (k: string) => compared.filter((p) => p.position === k);
  const dearer = of("Dearer"), cheaper = of("Cheaper");
  const cost = sum(dearer.map((p) => (p.price - p.rivalPrice!) * sum(p.units)));
  const room = sum(cheaper.map((p) => (p.rivalPrice! - p.price) * sum(p.units)));
  const shown = kind === "All" ? compared : of(kind);
  return (
    <div className="page wide">
      <h1>Cheaper on {cheaper.length} things, dearer on {dearer.length}</h1>
      <p className="lead">{compared.length} of the 500 products are also sold by a competitor. If sales had stayed the same, matching them on the dearer ones would have cost {about(cost)} of profit. Matching them on the cheaper ones would have added {about(room)}.</p>
      <fieldset className="chips"><legend className="unseen">Which prices to show</legend>
        {KINDS.map((k) => <label key={k} data-on={k === kind || undefined}><input type="radio" name="kind" checked={k === kind} onChange={() => setKind(k)} />{k === "Same" ? "Same price" : k} <b>{k === "All" ? compared.length : of(k).length}</b></label>)}
      </fieldset>
      <div className="gaps">
        <div className="gaps-head" aria-hidden="true"><span>Product</span><span className="gaps-scale"><i>Cheaper than them</i><i>Dearer than them</i></span><span className="n">Ours</span><span className="n">Theirs</span></div>
        <ul>
            {shown.map((p) => {
              const g = gap(p);
              return (
                <motion.li key={p.id} layout={still ? false : "position"} initial={false} transition={{ type: "spring", stiffness: 420, damping: 38 }}>
                  <span className="who"><strong>{p.name}</strong><small>{p.rival}</small></span>
                  <span className="rail-bar"><i data-kind={p.position} style={{ width: `${Math.max((50 * Math.abs(g)) / WIDEST, .4)}%`, [g >= 0 ? "left" : "right"]: "50%" }} />
                    <b style={{ [g >= 0 ? "left" : "right"]: `calc(${50 + (50 * Math.abs(g)) / WIDEST}% + 6px)` }}>{p.position === "Same" ? "Same" : `${Math.abs(g).toFixed(1)}%`}<span className="unseen"> {p.position === "Same" ? "price" : p.position.toLowerCase()}</span></b></span>
                  <span className="n price"><span className="whose">Ours </span>{price(p.price)}</span>
                  <span className="n price"><span className="whose">Theirs </span>{price(p.rivalPrice!)}</span>
                </motion.li>
              );
            })}
        </ul>
      </div>
      <p className="small">"Same" means within 1%. {count(compared.length)} competitor prices were read from a saved, made-up web page with BeautifulSoup.</p>
    </div>
  );
}
