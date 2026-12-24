import type { Product } from "./data.ts";
import { sum } from "./words.ts";

/** Which categories share a shelf, chosen so the four shelves are about equally full. */
export const SHELVES = [["Electronics"], ["Clothing", "Office", "Automotive"], ["Sports", "Home & Garden"], ["Toys", "Books", "Beauty", "Food"]];

type Tile = (c: CanvasRenderingContext2D, s: number, [back, front, extra]: string[]) => void;
type Look = { colours: [string, string, string][]; draw: Tile };

const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, from = 0, to = 7) => {
  c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, from, to); c.fill();
};
const box = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, round = 0) => {
  c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill();
};
const shape = (c: CanvasRenderingContext2D, colour: string, points: number[]) => {
  c.fillStyle = colour; c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
};

/** One repeat pattern for each category, in the flat style of old own-brand packets. */
export const LOOKS: Record<string, Look> = {
  "Electronics": {
    colours: [["#1f3a78", "#8ccbe8", "#fff7f0"], ["#8ccbe8", "#1f3a78", "#fff7f0"], ["#fff7f0", "#1f3a78", "#ef7430"]],
    draw: (c, s, [, b, e]) => { box(c, s * .1, s * .1, s * .8, s * .8, b, s * .2); box(c, s * .24, s * .24, s * .52, s * .52, e, s * .14); box(c, s * .38, s * .38, s * .24, s * .24, b, s * .07); },
  },
  "Clothing": {
    colours: [["#c92f2a", "#f7a9b8", "#fff7f0"], ["#f7a9b8", "#c92f2a", "#fff7f0"], ["#fff7f0", "#c92f2a", "#1f3a78"]],
    draw: (c, s, [, b, e]) => { box(c, 0, 0, s * .3, s, b); box(c, s * .5, 0, s * .12, s, e); box(c, s * .74, 0, s * .08, s, b); },
  },
  "Office": {
    colours: [["#0e7c86", "#fff7f0", "#f0b323"], ["#fff7f0", "#0e7c86", "#f0b323"], ["#f0b323", "#0e7c86", "#fff7f0"]],
    draw: (c, s, [, b, e]) => { for (const y of [0, .5]) for (const x of [0, .5]) box(c, s * (x + .06), s * (y + .06), s * .38, s * .38, x === y ? b : e); },
  },
  "Automotive": {
    colours: [["#4d5a66", "#d9dfe2", "#ef7430"], ["#d9dfe2", "#4d5a66", "#ef7430"], ["#ef7430", "#4d5a66", "#fff7f0"]],
    draw: (c, s, [, b, e]) => { for (const [y, colour] of [[0, b], [.5, e]] as const) shape(c, colour, [0, s * (y + .3), s * .5, s * y, s, s * (y + .3), s, s * (y + .5), s * .5, s * (y + .2), 0, s * (y + .5)]); },
  },
  "Sports": {
    colours: [["#ef7430", "#fff7f0", "#6b2f1e"], ["#6b2f1e", "#ef7430", "#fff7f0"], ["#fff7f0", "#ef7430", "#6b2f1e"]],
    draw: (c, s, [, b, e]) => { for (const [x, w, colour] of [[-.9, .3, b], [.1, .3, b], [-.45, .14, e], [.55, .14, e]] as const) shape(c, colour, [s * x, s, s * (x + 1), 0, s * (x + 1 + w), 0, s * (x + w), s]); },
  },
  "Home & Garden": {
    colours: [["#76862b", "#f0b323", "#fff7f0"], ["#f0b323", "#76862b", "#fff7f0"], ["#fff7f0", "#76862b", "#ef7430"]],
    draw: (c, s, [, b, e]) => { disc(c, s * .5, s * .5, s * .46, b, Math.PI, 0); disc(c, s * .5, s * .5, s * .24, e, Math.PI, 0); disc(c, 0, s, s * .46, b, Math.PI, 0); disc(c, s, s, s * .46, b, Math.PI, 0); disc(c, 0, s, s * .24, e, Math.PI, 0); disc(c, s, s, s * .24, e, Math.PI, 0); },
  },
  "Toys": {
    colours: [["#f0b323", "#c92f2a", "#1f6fb5"], ["#1f6fb5", "#f0b323", "#fff7f0"], ["#c92f2a", "#f0b323", "#fff7f0"]],
    draw: (c, s, [, b, e]) => { disc(c, s * .27, s * .27, s * .2, b); shape(c, e, [s * .55, s * .47, s * .77, s * .05, s * .97, s * .47]); box(c, s * .08, s * .57, s * .36, s * .36, e); disc(c, s * .75, s * .75, s * .2, b); },
  },
  "Books": {
    colours: [["#6b2f1e", "#f7a9b8", "#f0b323"], ["#f7a9b8", "#6b2f1e", "#fff7f0"], ["#fff7f0", "#6b2f1e", "#76862b"]],
    draw: (c, s, [, b, e]) => { box(c, 0, s * .06, s, s * .2, b); box(c, 0, s * .38, s, s * .07, e); box(c, 0, s * .54, s, s * .07, e); box(c, 0, s * .74, s, s * .12, b); },
  },
  "Beauty": {
    colours: [["#7b2b62", "#f7a9b8", "#fff7f0"], ["#f7a9b8", "#7b2b62", "#fff7f0"], ["#fff7f0", "#d9628a", "#7b2b62"]],
    draw: (c, s, [, b, e]) => { for (const [x, y] of [[.5, .24], [.76, .5], [.5, .76], [.24, .5]]) disc(c, s * x, s * y, s * .2, b); disc(c, s * .5, s * .5, s * .15, e); },
  },
  "Food": {
    colours: [["#1d7a4c", "#c5dc7f", "#fff7f0"], ["#c5dc7f", "#1d7a4c", "#fff7f0"], ["#fff7f0", "#1d7a4c", "#ef7430"]],
    draw: (c, s, [, b, e]) => {
      const leaf = (x: number, y: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.moveTo(x, y + s * .5); c.quadraticCurveTo(x, y, x + s * .5, y); c.quadraticCurveTo(x + s * .5, y + s * .5, x, y + s * .5); c.fill(); };
      leaf(0, 0, b); leaf(s * .5, s * .5, b); leaf(s * .5, 0, e);
    },
  },
};

const patterns = new Map<string, CanvasPattern>();
function pattern(category: string, way: number, size: number, dpr: number) {
  const key = `${category}${way}/${size}@${dpr}`;
  let made = patterns.get(key);
  if (!made) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.round(size * dpr);
    const c = canvas.getContext("2d")!;
    c.scale(canvas.width / size, canvas.width / size);
    const look = LOOKS[category];
    c.fillStyle = look.colours[way][0];
    c.fillRect(0, 0, size, size);
    look.draw(c, size, look.colours[way]);
    made = c.createPattern(canvas, "repeat")!;
    made.setTransform(new DOMMatrix().scale(size / canvas.width));
    patterns.set(key, made);
  }
  return made;
}

const FACE = '"Sofia Sans Extra Condensed Variable"';
const shades = new Map<string, number>();
function luminance(hex: string) {
  let shade = shades.get(hex);
  if (shade === undefined) {
    const n = parseInt(hex.slice(1), 16);
    shades.set(hex, shade = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000);
  }
  return shade;
}

export type Name = { size: number; lines: string[]; wide: number };
/** The biggest type that fits the name on a pack this size, on up to three lines. Slow, so do it once per size. */
export function fitName(name: string, w: number, h: number): Name | null {
  if (w <= 34 || h <= 26) return null;
  const c = (ruler ??= document.createElement("canvas").getContext("2d")!);
  const room = w - 10, tall = Math.min(h - 10, 72);
  for (let size = Math.min(34, Math.floor(tall)); size >= 12; size -= 2) {
    c.font = `750 ${size}px ${FACE}`;
    const lines: string[] = [];
    for (const word of name.split(" ")) {
      const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && c.measureText(longer).width <= room) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    const wide = Math.max(...lines.map((line) => c.measureText(line).width));
    if (lines.length <= 3 && lines.length * size * .92 <= tall && wide <= room) return { size, lines, wide: wide + 10 };
  }
  return null;
}
let ruler: CanvasRenderingContext2D | undefined;

/** Draws a pack standing on (x, floor). */
export function drawPack(c: CanvasRenderingContext2D, pack: { category: string; way: number }, x: number, floor: number, w: number, h: number,
  { dpr, name = null, art = 1, dark = false }: { dpr: number; name?: Name | null; art?: number; dark?: boolean }) {
  if (w < .3 || h < .3) return;
  const [back, front] = LOOKS[pack.category].colours[pack.way];
  if (w < 3) {
    // Too thin for a pattern: one flat colour that shows up against the shelf.
    c.fillStyle = (luminance(front) > luminance(back)) === dark ? front : back;
    c.fillRect(x, floor - h, w, h);
    return;
  }
  c.translate(x, floor);
  c.fillStyle = pattern(pack.category, pack.way, (w < 14 ? 20 : 34) * art, dpr);
  c.fillRect(0, -h, w, h);
  // The name goes on a plain band, low on the pack. While a pack is growing it waits until there's room.
  if (name && w >= name.wide * art - 1) {
    const line = name.size * .92 * art;
    const tall = name.lines.length * line + 8 * art;
    if (tall <= h) {
      const bottom = h > tall + 22 * art ? 8 * art : (h - tall) / 2;
      c.fillStyle = back;
      c.fillRect(0, -bottom - tall, w, tall);
      c.fillStyle = luminance(back) > 140 ? "#2b0f1e" : "#fff7f0";
      c.font = `750 ${name.size * art}px ${FACE}`;
      name.lines.forEach((text, n) => c.fillText(text, 5 * art, -bottom - tall + 4 * art + line * (n + .8)));
    }
  }
  c.translate(-x, -floor);
}

export type Pack = Product & { shelf: number; way: number };

/** Every product in its place: by shelf, then category, then best seller first. The order never changes. */
export function stock(products: Product[]): Pack[] {
  return SHELVES.flatMap((categories, shelf) => categories.flatMap((category) =>
    products.filter((p) => p.category === category)
      .sort((a, b) => sum(b.revenue) - sum(a.revenue))
      .map((p, n) => ({ ...p, shelf, way: n % 3 }))));
}

/** Takings and profit in dollars, for one month (0 to 11) or the whole year (null). */
export function sales(product: Product, month: number | null) {
  const pick = (list: number[]) => (month === null ? sum(list) : list[month]);
  return { units: pick(product.units), revenue: pick(product.revenue) / 100, profit: pick(product.profit) / 100 };
}
