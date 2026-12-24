import { useEffect, useRef, useState } from "react";
import { Trouble } from "../bits.tsx";
import { ask, useData, type Result } from "../data.ts";
import { count } from "../words.ts";

const MONEY = /revenue|profit|price|cost|discount|average_order|october|december|spent/;
const PLAIN = /rank|pct|times/;
function show(value: Result["rows"][number][number], column: string) {
  if (value === null) return "–";
  if (typeof value !== "number") return String(value);
  if (/pct/.test(column)) return `${value}%`;
  if (MONEY.test(column) && !PLAIN.test(column)) return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2 });
  return /key|year/.test(column) ? String(value) : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
const title = (column: string) => (column.charAt(0).toUpperCase() + column.slice(1)).replaceAll("_", " ").replace(/ pct$/, "");

function save(result: Result) {
  // A leading = + - @ would run as a formula in a spreadsheet.
  const cell = (v: unknown) => { const s = v === null ? "" : String(v); const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([[result.columns, ...result.rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  link.download = "answer.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Ask() {
  const { data, failed, again } = useData("ask");
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [sql, setSql] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const turn = useRef(0);

  async function run(body: { sql: string } | { question: string }, about = "") {
    const mine = ++turn.current;
    setBusy(true); setError(""); setAsked(about);
    try {
      const found = await ask(body);
      if (mine !== turn.current) return;
      setSql(found.sql); setResult(found);
    } catch (e) {
      if (mine !== turn.current) return;
      const written = (e as { sql?: string }).sql;
      if (written) setSql(written);
      setResult(null); setError((e as Error).message);
    } finally { if (mine === turn.current) setBusy(false); }
  }
  const ready = (n: number) => { const q = data!.questions[n]; setSql(q.sql); run({ sql: q.sql }, q.question); };
  useEffect(() => { if (data && !turn.current) ready(0); }, [data]);

  if (failed) return <Trouble again={again} />;
  return (
    <div className="page wide">
      <h1>Ask the warehouse</h1>
      <p className="lead">{data?.ai ? "Ask in your own words and Gemini writes the query, pick a ready question, or write SQL yourself." : "Pick a question to see the query that answers it, then change it or write your own. Every query runs for real."}</p>
      {data?.ai && (
        <form className="own" onSubmit={(e) => { e.preventDefault(); if (question.trim()) run({ question }, question.trim()); }}>
          <label htmlFor="question">Your question</label>
          <div><input id="question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={300} placeholder="Which toys sold best in December?" /><button className="main" disabled={busy || !question.trim()}>Ask</button></div>
        </form>
      )}
      <div className="desk">
        <div className="ready">
          <h2>Ready questions</h2>
          <ul>{data?.questions.map((q, n) => <li key={q.question}><button aria-pressed={asked === q.question} onClick={() => ready(n)}>{q.question}</button></li>)}</ul>
        </div>
        <div className="work">
          <form onSubmit={(e) => { e.preventDefault(); run({ sql }); }}>
            <label htmlFor="sql">SQL</label>
            <textarea id="sql" value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" rows={Math.min(14, Math.max(7, sql.split("\n").length + 1))} maxLength={4000}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run({ sql }); } }} />
            <div className="row"><button className="main" disabled={busy || !sql.trim()}>{busy ? "Running" : "Run query"}</button><span className="small">Reading only. Stops after 5 seconds or 200 rows.</span></div>
          </form>
          {error && <p className="problem" role="alert">{error}</p>}
          {result && (
            <section className="answer" aria-busy={busy} key={turn.current}>
              <div className="row">
                <p role="status">{result.rows.length === 0 ? "No rows match." : `${result.more ? "The first " : ""}${count(result.rows.length)} ${result.rows.length === 1 ? "row" : "rows"} in ${result.ms} ms.`} {result.note}</p>
                {result.rows.length > 0 && <button onClick={() => save(result)}>Download CSV</button>}
              </div>
              {result.rows.length > 0 && (
                <div className="table-wrap" tabIndex={0} role="region" aria-label="Answer">
                  <table>
                    <thead><tr>{result.columns.map((c, n) => <th key={n} className={typeof result.rows[0][n] === "number" ? "n" : ""}>{title(c)}</th>)}</tr></thead>
                    <tbody>{result.rows.map((row, n) => <tr key={n}>{row.map((v, m) => <td key={m} className={typeof v === "number" ? "n" : ""}>{show(v, result.columns[m])}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
      <section>
        <h2>What's in the warehouse</h2>
        <div className="tables">{data && Object.entries(data.tables).map(([name, columns]) => <details key={name}><summary><code>{name}</code></summary><ul>{columns.map((c) => <li key={c.name}><code>{c.name}</code> <span>{c.kind}</span></li>)}</ul></details>)}</div>
      </section>
    </div>
  );
}
