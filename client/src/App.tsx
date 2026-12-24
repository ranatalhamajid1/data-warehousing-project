import { lazy, Suspense, useEffect, useRef } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Store } from "./pages/Store.tsx";

const Takings = lazy(() => import("./pages/Takings.tsx"));
const Prices = lazy(() => import("./pages/Prices.tsx"));
const Customers = lazy(() => import("./pages/Customers.tsx"));
const Ask = lazy(() => import("./pages/Ask.tsx"));
const How = lazy(() => import("./pages/How.tsx"));

const PAGES = [["/", "Shelves"], ["/takings", "Takings"], ["/prices", "Prices"], ["/customers", "Customers"], ["/ask", "Ask"], ["/how", "How it works"]] as const;

function Lost() {
  return (
    <section className="page wide lost">
      <h1>Nothing on this shelf</h1>
      <p>There's no page at this address.</p>
      <Link className="button main" to="/">Back to the shop</Link>
    </section>
  );
}

export function App() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    document.title = `${PAGES.find(([to]) => to === pathname && to !== "/")?.[1] ?? (PAGES.some(([to]) => to === pathname) ? "" : "Not found")} – Retail Analytics`.replace(/^ – /, "");
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="top">
        <div className="wide">
          <Link to="/" className="name">Retail Analytics</Link>
          <nav aria-label="Pages">{PAGES.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}</nav>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        <Suspense fallback={<div className="page" />}>
          <Routes>
            <Route path="/" element={<Store />} />
            <Route path="/takings" element={<Takings />} />
            <Route path="/prices" element={<Prices />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/ask" element={<Ask />} />
            <Route path="/how" element={<How />} />
            <Route path="*" element={<Lost />} />
          </Routes>
        </Suspense>
      </main>
      <footer>
        <div className="wide">
          <p>The shop, its customers and its sales are made up. The calculations are real: <Link to="/how">see how it works</Link>.</p>
          <p>Built by Rana Muhammad Talha Majid. The first version was a course project at UET Taxila with Muhammad Ibtasam Ali and Ahmed Muneer. <a href="https://github.com/ranatalhamajid1/data-warehousing-project">Code on GitHub</a></p>
        </div>
      </footer>
    </>
  );
}
