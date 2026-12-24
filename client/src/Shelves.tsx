import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { drawPack, fitName, sales, SHELVES, type Name, type Pack } from "./packs.ts";
import { count, money, percent, short, sum } from "./words.ts";

const RAIL = 50, AISLE = 14, NARROWEST = 112, HEADROOM = 18;
/** The margin that would fill a shelf to the top. No product keeps more than this. */
const TALLEST = 66;

export type Spot = { pack: Pack; from: DOMRect };
type Body = { w: number; vw: number; h: number; vh: number; lift: number; vl: number; drop: number; vd: number; wait: number; ink: number };

const spring = (at: number, speed: number, to: number, stiff: number, damp: number, dt: number) => {
  const next = speed + ((to - at) * stiff - speed * damp) * dt;
  return [at + next * dt, next] as const;
};

/** Dollars that one pixel stands for. Every month shares a scale, so a quiet month leaves its shelves half empty. */
function dollarsPerPixel(packs: Pack[], month: number | null, width: number) {
  const fullest = Math.max(...SHELVES.map((_, shelf) => {
    const here = packs.filter((p) => p.shelf === shelf);
    if (month === null) return sum(here.map((p) => sum(p.revenue)));
    return Math.max(...Array.from({ length: 12 }, (_, m) => sum(here.map((p) => p.revenue[m]))));
  }));
  return fullest / 100 / (width - AISLE * 2 - 70);
}

export function Shelves({ packs, month, search, ready, onOpen, away }: {
  packs: Pack[]; month: number | null; search: string; ready: boolean; onOpen: (spot: Spot) => void; away: string | null;
}) {
  const still = useReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<Record<string, HTMLDivElement | null>>({});
  const [width, setWidth] = useState(0);
  const [near, setNear] = useState<number | null>(null);
  const [told, setTold] = useState("");
  const [typing, setTyping] = useState(false);
  const bodies = useRef<Body[]>([]);
  const xs = useRef<Float32Array>(new Float32Array(0));
  const wake = useRef<() => void>(() => {});

  const shelfHeight = width > 1000 ? 138 : 118;
  const tall = SHELVES.length * (HEADROOM + shelfHeight + RAIL);
  const floor = (shelf: number) => (shelf + 1) * (HEADROOM + shelfHeight) + shelf * RAIL;

  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(frame.current!);
    return () => watch.disconnect();
  }, []);

  const goal = useMemo(() => {
    if (!width) return null;
    const scale = dollarsPerPixel(packs, month, width);
    const words = search.trim().toLowerCase();
    return {
      scale,
      packs: packs.map((pack) => {
        const { revenue, profit } = sales(pack, month);
        return {
          w: revenue / scale,
          h: revenue ? Math.max(4, ((100 * profit) / revenue / TALLEST) * shelfHeight) : 0,
          found: !words || pack.name.toLowerCase().includes(words) || pack.category.toLowerCase().includes(words),
        };
      }),
    };
  }, [packs, month, search, width, shelfHeight]);

  const live = useRef({ goal, near, away, ready, still });
  live.current = { goal, near, away, ready, still };

  useEffect(() => {
    if (!width || !canvas.current) return;
    const c = canvas.current.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.current.width = width * dpr;
    canvas.current.height = tall * dpr;
    if (bodies.current.length !== packs.length) {
      bodies.current = packs.map((_, n) => ({ w: 0, vw: 0, h: 0, vh: 0, lift: 0, vl: 0, drop: -46, vd: 0, wait: (n / packs.length) * .75, ink: 1 }));
      xs.current = new Float32Array(packs.length);
    }
    const board = getComputedStyle(frame.current!);
    const lights = matchMedia("(prefers-color-scheme: dark)");
    let running = 0, last = 0;
    let wood = board.getPropertyValue("--board");
    // The name that fits each pack once it has settled. Worked out again when the goal or the font changes.
    let names: (Name | null)[] = [], fittedTo: unknown = null;
    const look = (n: number) => ({ dpr, name: names[n], dark: lights.matches });

    const step = (now: number) => {
      const { goal, near, away, ready, still } = live.current;
      const dt = Math.min(.07, last ? (now - last) / 1000 : .016), parts = Math.ceil(dt / .009);
      last = now;
      let moving = false;
      if (goal && fittedTo !== goal) { fittedTo = goal; names = packs.map((p, n) => fitName(p.name, goal.packs[n].w - 1.5, goal.packs[n].h)); }
      if (goal && ready) {
        packs.forEach((pack, n) => {
          const b = bodies.current[n], to = goal.packs[n];
          const up = near === n && !away ? 9 : 0, ink = to.found ? 1 : .13;
          if (still) { Object.assign(b, { w: to.w, h: to.h, lift: up, drop: 0, wait: 0, ink }); return; }
          if (b.wait > 0) { b.wait -= dt; b.w = to.w; b.h = to.h; moving = true; return; }
          for (let part = 0; part < parts; part++) {
            [b.w, b.vw] = spring(b.w, b.vw, to.w, 130, 21, dt / parts);
            [b.h, b.vh] = spring(b.h, b.vh, to.h, 170, 17 + (n % 5), dt / parts);
            [b.lift, b.vl] = spring(b.lift, b.vl, up, 420, 24, dt / parts);
            [b.drop, b.vd] = spring(b.drop, b.vd, 0, 260, 19, dt / parts);
          }
          b.ink += (ink - b.ink) * Math.min(1, dt * 12);
          if (Math.abs(b.w - to.w) + Math.abs(b.h - to.h) + Math.abs(b.lift - up) + Math.abs(b.drop) + Math.abs(b.ink - ink) * 20 > .12 || Math.abs(b.vw) + Math.abs(b.vh) + Math.abs(b.vd) > 1) moving = true;
          else Object.assign(b, { w: to.w, h: to.h, lift: up, drop: 0, vw: 0, vh: 0, vd: 0, vl: 0, ink });
        });
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, width, tall);
      let x = 0, shelf = -1, category = "", start = 0;
      packs.forEach((pack, n) => {
        if (pack.shelf !== shelf) { shelf = pack.shelf; x = AISLE; category = pack.category; start = x; }
        else if (pack.category !== category) { x = Math.max(x, start + NARROWEST) + 10; category = pack.category; start = x; }
        const label = start === x ? labels.current[category] : null;
        if (label) label.style.transform = `translate(${x.toFixed(1)}px, ${floor(shelf) + 9}px)`;
        const b = bodies.current[n];
        xs.current[n] = x;
        if (ready && (b.wait <= 0 || still) && pack.id !== away) {
          c.globalAlpha = b.ink * Math.max(0, 1 + b.drop / 46);
          const slim = b.w > 5 ? 1.5 : b.w > 2 ? .7 : .3;
          drawPack(c, pack, x, floor(shelf) + b.drop - b.lift, Math.max(.3, b.w - slim), Math.max(0, b.h), look(n));
          if (near === n && typing) {
            c.globalAlpha = 1; c.strokeStyle = board.getPropertyValue("--ink"); c.lineWidth = 3;
            c.strokeRect(x - 3, floor(shelf) - b.lift - b.h - 3, b.w + 5, b.h + 6);
          }
        }
        x += Math.max(0, b.w);
      });
      c.globalAlpha = 1;
      c.fillStyle = wood;
      SHELVES.forEach((_, n) => c.fillRect(0, floor(n), width, 7));
      if (moving) running = requestAnimationFrame(step);
      else { running = 0; last = 0; }
    };
    wake.current = () => { if (!running) { last = 0; running = requestAnimationFrame(step); } };
    wake.current();
    const redraw = () => { wood = board.getPropertyValue("--board"); wake.current(); };
    lights.addEventListener("change", redraw);
    // The names are set in a web font, so draw again once it's here.
    document.fonts.load('750 20px "Sofia Sans Extra Condensed Variable"').then(() => { fittedTo = null; redraw(); });
    return () => { cancelAnimationFrame(running); running = 0; lights.removeEventListener("change", redraw); };
  }, [packs, width, tall, typing]);

  useEffect(() => wake.current(), [goal, near, away, ready, still]);

  const place = useCallback((n: number) => {
    const to = goal!.packs[n];
    return { x: xs.current[n], w: to.w, top: floor(packs[n].shelf) - to.h, h: to.h };
  }, [goal, packs, shelfHeight]);

  function find(event: React.PointerEvent | React.MouseEvent) {
    const at = canvas.current!.getBoundingClientRect();
    const px = event.clientX - at.left, py = event.clientY - at.top;
    let best: number | null = null, closest = 7;
    packs.forEach((pack, n) => {
      if (!goal || !goal.packs[n].w || !goal.packs[n].found) return;
      const b = floor(pack.shelf);
      if (py > b + 4 || py < b - Math.max(goal.packs[n].h, 40) - 12) return;
      const off = Math.max(xs.current[n] - px, px - xs.current[n] - bodies.current[n].w, 0);
      if (off < closest) { closest = off; best = n; }
    });
    return best;
  }
  function open(n: number) {
    const at = canvas.current!.getBoundingClientRect(), p = place(n);
    onOpen({ pack: packs[n], from: new DOMRect(at.left + p.x, at.top + p.top, Math.max(p.w, 3), p.h) });
  }
  const say = (n: number) => {
    const s = sales(packs[n], month);
    return `${packs[n].name}, ${packs[n].category}. Sold for ${money(s.revenue)}, kept ${percent(s.profit, s.revenue)}%.`;
  };

  function keys(event: React.KeyboardEvent) {
    const from = near ?? -1;
    const usable = (n: number) => goal!.packs[n]?.w > 0 && goal!.packs[n].found;
    const walk = (by: number) => { let n = from + by; while (n >= 0 && n < packs.length && !usable(n)) n += by; return usable(n) ? n : null; };
    const jump = (by: number) => {
      if (from < 0) return walk(1);
      const middle = xs.current[from] + goal!.packs[from].w / 2;
      const there = packs.map((_, n) => n).filter((n) => packs[n].shelf === packs[from].shelf + by && usable(n));
      return there.sort((a, b) => Math.abs(xs.current[a] + goal!.packs[a].w / 2 - middle) - Math.abs(xs.current[b] + goal!.packs[b].w / 2 - middle))[0] ?? null;
    };
    const next = { ArrowRight: () => walk(1), ArrowLeft: () => walk(-1), ArrowDown: () => jump(1), ArrowUp: () => jump(-1) }[event.key];
    if (next && goal) {
      event.preventDefault();
      const n = next();
      if (n !== null) { setTyping(true); setNear(n); setTold(say(n)); const p = place(n); frame.current!.parentElement!.scrollTo?.({ left: p.x + p.w / 2 - frame.current!.parentElement!.clientWidth / 2 }); }
    } else if ((event.key === "Enter" || event.key === " ") && near !== null) {
      event.preventDefault();
      open(near);
    } else if (event.key === "Escape") setNear(null);
  }

  const shown = near !== null && goal && !away ? { ...sales(packs[near], month), pack: packs[near], at: place(near) } : null;
  return (
    <div className="shelves-scroll">
      <div ref={frame} className="shelves" style={{ height: width ? tall : 780 }} tabIndex={0} role="group"
        aria-label="The shelves. Use the arrow keys to go from pack to pack and Enter to open one."
        onKeyDown={keys} onBlur={() => { setNear(null); setTyping(false); }}
        onPointerMove={(e) => { if (e.pointerType !== "touch") { setTyping(false); setNear(find(e)); } }} onPointerLeave={() => setNear(null)}
        onClick={(e) => { const n = find(e); if (n !== null) open(n); }}
        data-over={near !== null || undefined}>
        <canvas ref={canvas} style={{ width, height: tall }} aria-hidden="true" />
        {width > 0 && SHELVES.flat().map((category) => {
          const all = packs.filter((p) => p.category === category).map((p) => sales(p, month));
          const revenue = sum(all.map((s) => s.revenue));
          return (
            <div key={category} ref={(el) => { labels.current[category] = el; }} className="tag">
              <strong>{category}</strong>
              <span>{short(revenue)}, keeps {percent(sum(all.map((s) => s.profit)), revenue)}%</span>
            </div>
          );
        })}
        {shown && (
          <div className="tip" style={{ left: Math.min(Math.max(shown.at.x + shown.at.w / 2, 122), width - 122), top: Math.max(shown.at.top - 20, 74) }} aria-hidden="true">
            <strong>{shown.pack.name}</strong>
            <span>{money(shown.revenue)} for {count(shown.units)} sold</span>
            <span>{shown.profit < 0 ? `Lost ${money(-shown.profit)}` : `Kept ${money(shown.profit)}, or ${percent(shown.profit, shown.revenue)}%`}</span>
          </div>
        )}
      </div>
      <p className="unseen" aria-live="polite">{told}</p>
    </div>
  );
}
