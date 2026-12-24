import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawPack, fitName, sales } from "./packs.ts";
import type { Spot } from "./Shelves.tsx";
import { count, day, money, MONTHS, percent, price, sum } from "./words.ts";

/** A product taken off the shelf: its pack flies to the ticket and back again. */
export function Ticket({ spot, month, onClose }: { spot: Spot; month: number | null; onClose: () => void }) {
  const { pack, from } = spot;
  const still = useReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const leaving = useRef(false);
  const [over, setOver] = useState<number | null>(null);
  const year = sales(pack, null);
  const margin = percent(year.profit, year.revenue);
  const most = Math.max(...pack.revenue);
  const busiest = pack.revenue.indexOf(most);
  const shown = over ?? month;

  // The big pack has the proportions it has on the shelf, as far as they fit.
  const shape = Math.min(Math.max(from.width / Math.max(from.height, 1), .62), 1.7);
  const w = shape > 1 ? 210 : 210 * shape, h = w / shape;

  const travel = () => {
    const at = art.current!.getBoundingClientRect();
    return { x: from.left + from.width / 2 - at.left - at.width / 2, y: from.top + from.height / 2 - at.top - at.height / 2, scaleX: from.width / at.width, scaleY: from.height / at.height, rotate: 0 };
  };

  useLayoutEffect(() => {
    dialog.current!.showModal();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = art.current!;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const c = canvas.getContext("2d")!;
    c.scale(dpr, dpr);
    drawPack(c, pack, 0, h, w, h, { dpr, name: fitName(pack.name, w / 1.7, h / 1.7), art: 1.7 });
    if (still) return;
    const start = travel();
    animate(canvas, { x: [start.x, 0], y: [start.y, 0], scaleX: [start.scaleX, 1], scaleY: [start.scaleY, 1], rotate: [0, -3] }, { type: "spring", stiffness: 190, damping: 23 });
    animate(dialog.current!.querySelector(".ticket-card")!, { opacity: [0, 1], x: [40, 0] }, { duration: .32, delay: .1, ease: [.2, .8, .2, 1] });
  }, []);

  useEffect(() => { document.documentElement.classList.add("held"); return () => document.documentElement.classList.remove("held"); }, []);

  async function close() {
    if (leaving.current) return;
    leaving.current = true;
    if (!still) {
      dialog.current!.classList.add("leaving");
      art.current!.style.transform = "none";
      const back = travel();
      await animate(art.current!, { x: [0, back.x], y: [0, back.y], scaleX: [1, back.scaleX], scaleY: [1, back.scaleY], rotate: [-3, 0] }, { duration: .3, ease: [.5, 0, .2, 1] });
    }
    dialog.current?.close();
    onClose();
  }

  const [whole, part] = pack.price.toFixed(2).split(".");
  return (
    <dialog ref={dialog} className="ticket" aria-labelledby="ticket-name" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => e.target === dialog.current && close()}>
      <div className="ticket-inside">
        <canvas ref={art} className="ticket-pack" style={{ width: w, height: h }} aria-hidden="true" />
        <div className="ticket-card">
          <button className="close" onClick={close} aria-label="Put it back"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg></button>
          <h2 id="ticket-name">{pack.name}</h2>
          <p className="ticket-price"><span className="unseen">{price(pack.price)}</span><span aria-hidden="true"><sup>$</sup>{count(+whole)}<sup>{part}</sup></span></p>
          <dl>
            <div><dt>Costs the shop</dt><dd>{price(pack.cost)}</dd></div>
            <div><dt>Sold in 2024</dt><dd>{count(year.units)}</dd></div>
            <div><dt>Taken</dt><dd>{money(year.revenue)}</dd></div>
            <div><dt>Kept</dt><dd>{money(year.profit)}, or {margin}%</dd></div>
          </dl>
          <div className="year" onPointerLeave={() => setOver(null)}>
            <p>{shown === null
              ? `Best in ${MONTHS[busiest]}, with ${money(most / 100)}.`
              : `${MONTHS[shown]}: ${money(pack.revenue[shown] / 100)} for ${count(pack.units[shown])} sold.`}</p>
            <div className="year-bars" role="img" aria-label={`Sales by month: ${MONTHS.map((m, n) => `${m} ${money(pack.revenue[n] / 100)}`).join(", ")}`}>
              {pack.revenue.map((v, n) => (
                <span key={n} data-on={shown === n || undefined} onPointerEnter={() => setOver(n)}>
                  <i style={{ height: `${most ? (100 * v) / most : 0}%`, animationDelay: `${.15 + n * .025}s` }} />
                  <b>{MONTHS[n][0]}</b>
                </span>
              ))}
            </div>
          </div>
          {pack.rival && pack.rivalPrice && (
            <p className="rival">
              {pack.position === "Same" ? `${pack.rival} asks the same price.` : `${pack.rival} asks ${price(pack.rivalPrice)}, which is ${price(Math.abs(pack.price - pack.rivalPrice))} ${pack.position === "Dearer" ? "less" : "more"}.`}
              {" "}Checked on {day(pack.checked!)}.
            </p>
          )}
          <p className="small">{sum(pack.units.map((n) => (n ? 1 : 0))) === 12 ? "It sold in every month." : `It didn't sell at all in ${pack.units.filter((n) => !n).length} of the 12 months.`}</p>
        </div>
      </div>
    </dialog>
  );
}
