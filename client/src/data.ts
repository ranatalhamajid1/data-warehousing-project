import { useEffect, useState } from "react";

export type Product = {
  id: string; name: string; category: string; price: number; cost: number;
  rival: string | null; rivalPrice: number | null; checked: string | null;
  position: "Dearer" | "Same" | "Cheaper" | "Not compared";
  /** January to December. Money is in cents. */
  units: number[]; revenue: number[]; profit: number[];
};
export type Day = { date: string; day: string; orders: number; units: number; revenue: number; profit: number; average: number };
export type Segment = "Regulars" | "New faces" | "Regulars we are losing" | "Gone" | "Now and then";
export type Cell = { recency: number; frequency: number; segment: Segment; customers: number; revenue: number; days: number; orders: number };
export type Customer = { name: string; city: string; country: string; orders: number; revenue: number; average: number; segment: Segment; last: string };
export type Table = { layer: "raw" | "staging" | "marts" | "analytics"; name: string; about: string; rows: number; tests: number; passed: number; from: string[] };
export type Result = { sql: string; note: string | null; ms: number; columns: string[]; rows: (string | number | boolean | null)[][]; more: boolean };

type Answers = {
  store: { products: Product[] };
  takings: { days: Day[]; months: { category: string; month: number; revenue: number }[] };
  customers: { grid: Cell[]; top: Customer[]; never: number };
  how: { tables: Table[] };
  ask: { tables: Record<string, { name: string; kind: string }[]>; ai: boolean; questions: { question: string; sql: string }[] };
};

const kept: { [K in keyof Answers]?: Promise<Answers[K]> } = {};

function get<K extends keyof Answers>(name: K): Promise<Answers[K]> {
  const promise = (kept[name] as Promise<Answers[K]> | undefined) ?? fetch(`/api/${name}`).then((answer) => {
    if (!answer.ok) throw new Error();
    return answer.json() as Promise<Answers[K]>;
  });
  (kept as Record<string, unknown>)[name] = promise;
  promise.catch(() => delete kept[name]);
  return promise;
}

/** The data, or `failed` with a way to try again. */
export function useData<K extends keyof Answers>(name: K) {
  const [data, setData] = useState<Answers[K]>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let here = true;
    setFailed(false);
    get(name).then((found) => here && setData(found), () => here && setFailed(true));
    return () => { here = false; };
  }, [name, tries]);
  return { data, failed, again: () => setTries((n) => n + 1) };
}

export async function ask(body: { sql: string } | { question: string }): Promise<Result> {
  let answer: Response;
  try {
    answer = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error("The site didn't answer. Check your connection and try again."), { sql: undefined });
  }
  const found = await answer.json().catch(() => ({ error: "The site sent something this page can't read." }));
  if (!answer.ok) throw Object.assign(new Error(found.error), { sql: found.sql as string | undefined });
  return found;
}
