"use client";
import ReorderGrip, { reorder } from "./ReorderGrip";
import { useState, type RefObject } from "react";
import { Check, Plus, Search, ArrowUpRight, FileText, X } from "lucide-react";
import {
  companyFor,
  reportFor,
  findCompanies,
  symbolOf,
  validSymbol,
  modelCount,
  tickerCount,
  coverageEnd,
} from "@/lib/directory";
import {
  library,
  change,
  pct,
  type Report,
  type Page,
  type Tracked,
  type Book,
} from "@/lib/research";

// Keep the native picker for touch and keyboard users. Filter it down to the
// relevant issuers instead of rendering thousands of options.
export function CompanyPicker({
  value,
  onPick,
  label = "Company",
  exclude = "",
  disabled = false,
}: {
  value: Report;
  onPick: (report: Report) => void;
  label?: string;
  exclude?: string;
  disabled?: boolean;
}) {
  const [q, search] = useState("");
  const options = q.trim()
    ? findCompanies(q, true, exclude).map((x) => x.report!)
    : library
        .filter((x) => x.ticker !== exclude)
        .map((x) => reportFor(x.ticker)!);
  const choices = [value, ...options.filter((r) => r.ticker !== value.ticker)];
  return (
    <div className="issuer-picker">
      <label>
        {label}
        <select
          disabled={disabled}
          value={value.ticker}
          onChange={(e) => {
            onPick(reportFor(e.target.value)!);
            search("");
          }}
        >
          {choices.map((c) => (
            <option key={c.ticker} value={c.ticker}>
              {c.name} · {c.ticker} · FY {c.year}
            </option>
          ))}
        </select>
      </label>
      <input
        type="search"
        aria-label={"Search " + label.toLowerCase()}
        placeholder="Find another company or ticker…"
        value={q}
        disabled={disabled}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (options.length) {
              onPick(options[0]);
              search("");
            }
          }
        }}
      />
      {q.trim() && (
        <div className="issuer-options">
          {options.length ? (
            options.slice(0, 5).map((c) => (
              <button
                key={c.ticker}
                type="button"
                onClick={() => {
                  onPick(c);
                  search("");
                }}
              >
                {c.ticker} · {c.name}
              </button>
            ))
          ) : (
            <small>
              No matching models. You can still track a symbol in the watchlist.
            </small>
          )}
        </div>
      )}
    </div>
  );
}

function Spark({ r }: { r: Report }) {
  const lo = Math.min(...r.sales),
    span = Math.max(...r.sales) - lo;
  const line = r.sales.map(
    (s, i) => 3 + i * 27 + "," + (span ? 24 - ((s - lo) / span) * 19 : 14),
  );
  return (
    <span
      className="stock-trend"
      style={{ color: change(r) < 0 ? "var(--loss)" : "var(--mint)" }}
      title="Annual sales growth"
    >
      <svg viewBox="0 0 60 30" width="58" height="30" aria-hidden>
        <polyline
          points={line.join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      {pct(change(r))}
    </span>
  );
}
function PriceEntry({
  item,
  save,
}: {
  item: Tracked;
  save: (x: Tracked) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <details className="quote-edit">
      <summary>
        {item.price
          ? "$" + item.price + " · " + item.date + " · Manual"
          : "Add a price"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          save({
            ticker: item.ticker,
            price: Number(data.get("price")),
            date: String(data.get("date")),
          });
          form.closest("details")?.removeAttribute("open");
        }}
      >
        <input
          required
          type="number"
          min="0.00000001"
          max="999999999999"
          step="any"
          aria-label="Price in USD"
          name="price"
          placeholder="Price in USD"
          defaultValue={item.price}
        />
        <input
          required
          aria-label="Price date"
          type="date"
          min="1900-01-01"
          max={today}
          name="date"
          defaultValue={item.date ?? today}
        />
        <button type="submit">Save price</button>
      </form>
    </details>
  );
}
export function StockFinder({
  dialog,
  book,
  select,
  open,
  watch,
  showWatch,
  query,
  setQuery,
  save,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  book: Book;
  select: (p: Page) => void;
  open: (r: Report) => void;
  watch: boolean;
  showWatch: (v: boolean) => void;
  query: string;
  setQuery: (v: string) => void;
  save: (items: Tracked[]) => void;
}) {
  const tracked = book.tracked ?? [];
  const q = query.trim().toUpperCase(),
    symbol = symbolOf(q);
  const pages =
    !watch && q
      ? book.pages
          .filter(
            (p) =>
              !p.archived &&
              (p.title + " " + p.report.ticker).toUpperCase().includes(q),
          )
          .slice(0, 4)
      : [];
  const suggestions = ["ANET", "ORCL", ...library.map((r) => r.ticker)];
  const itemFor = (ticker: string) =>
    companyFor(ticker) ?? {
      ticker,
      name: "Custom symbol",
      exchange: "Unverified",
      cik: "",
      report: undefined,
    };
  const [modelsOnly, setModelsOnly] = useState(false);
  const stocks = watch
    ? tracked
        .map((x) => itemFor(x.ticker))
        .filter(
          (c) =>
            !q ||
            (c.ticker + " " + c.name).toUpperCase().includes(q) ||
            c.ticker === symbol,
        )
    : q
      ? findCompanies(q, modelsOnly)
      : suggestions.map(itemFor);
  const custom =
    !watch &&
    !companyFor(symbol) &&
    validSymbol(symbol) &&
    !tracked.some((x) => x.ticker === symbol);
  function switchTo(next: boolean) {
    showWatch(next);
    setQuery("");
    dialog.current?.querySelector("input")?.focus();
  }
  function toggle(ticker: string) {
    if (tracked.some((t) => t.ticker === ticker))
      save(tracked.filter((t) => t.ticker !== ticker));
    else if (tracked.length < 200) save([{ ticker }, ...tracked]);
  }
  return (
    <dialog
      className="stock-finder"
      ref={dialog}
      aria-label="Company library"
      onClose={() => {
        showWatch(false);
        setQuery("");
      }}
    >
      <div className="row">
        <h2>Find a page or company</h2>
        <button
          aria-label="Close search"
          onClick={() => dialog.current?.close()}
        >
          <X size={18} />
        </button>
      </div>
      <div className="stock-input">
        <Search size={19} />
        <input
          autoFocus
          aria-label="Search by company or symbol"
          placeholder={
            watch ? "Filter watchlist" : "Try ANET, Oracle or a page title"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const first = stocks[0];
            if (pages.length && first?.ticker !== symbol) select(pages[0]);
            else if (first?.report) open(first.report);
            else if (first?.ticker === symbol && !watch) {
              if (!tracked.some((t) => t.ticker === symbol)) toggle(symbol);
              switchTo(true);
            }
          }}
        />
      </div>
      <div className="stock-tabs">
        <button aria-pressed={!watch} onClick={() => switchTo(false)}>
          Explore
        </button>
        <button aria-pressed={watch} onClick={() => switchTo(true)}>
          Watchlist · {tracked.length}
        </button>
      </div>
      {!watch && (
        <label className="model-filter">
          <input
            type="checkbox"
            checked={modelsOnly}
            onChange={(e) => setModelsOnly(e.target.checked)}
          />{" "}
          Only companies with a model
        </label>
      )}
      <div className="stock-results" key={query + watch}>
        {pages.map((p) => (
          <button key={p.id} className="choice" onClick={() => select(p)}>
            <FileText size={16} />
            <span style={{ flex: 1, textAlign: "left" }}>{p.title}</span>
            <small>{p.report.ticker}</small>
          </button>
        ))}
        <p>
          {watch
            ? "Track annual sales and save dated USD prices."
            : tickerCount.toLocaleString("en-US") +
              " symbols · " +
              modelCount.toLocaleString("en-US") +
              " models · Bulk coverage through " +
              coverageEnd}
        </p>
        {tracked.length >= 200 && (
          <p>Watchlist full. Remove a symbol to add another.</p>
        )}
        {stocks.length > 0 && (
          <div className="stock-columns">
            <span>Company</span>
            <span>Sales YoY</span>
            <span>Watch</span>
          </div>
        )}
        {stocks.map((c) => {
          const item = tracked.find((x) => x.ticker === c.ticker);
          const r = c.report;
          const title = (
            <span className="stock-id">
              <strong>{c.ticker}</strong>{" "}
              <small>
                {c.exchange} {r ? "· FY " + r.year : ""}
              </small>
              <span>{c.name}</span>
            </span>
          );
          return (
            <div
              className="stock-record"
              key={c.ticker}
              data-sort={watch && !q ? "stocks" : undefined}
              data-position={item ? tracked.indexOf(item) : -1}
            >
              <div className="stock-line">
                {watch && item && !q && (
                  <ReorderGrip
                    group="stocks"
                    label={c.ticker}
                    count={tracked.length}
                    index={tracked.indexOf(item)}
                    move={(to) =>
                      save(reorder(tracked, tracked.indexOf(item), to))
                    }
                  />
                )}
                {r ? (
                  <button className="stock-open" onClick={() => open(r)}>
                    {title}
                    <Spark r={r} />
                  </button>
                ) : (
                  <div className="stock-open">
                    {title}
                    {c.cik && (
                      <a
                        href={"https://www.sec.gov/edgar/browse/?CIK=" + c.cik}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Filings <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                )}
                <button
                  aria-label={(item ? "Untrack " : "Track ") + c.ticker}
                  className="stock-track"
                  disabled={!item && tracked.length >= 200}
                  aria-pressed={!!item}
                  onClick={() => toggle(c.ticker)}
                >
                  {item ? <Check size={17} /> : <Plus size={17} />}
                </button>
              </div>
              {!r && (
                <small>
                  Tracking only · No comparable three-year sales series in this
                  snapshot. Check filings or use + to track.
                </small>
              )}
              {watch && item && (
                <PriceEntry
                  item={item}
                  save={(next) =>
                    save(tracked.map((t) => (t === item ? next : t)))
                  }
                />
              )}
            </div>
          );
        })}
        {!stocks.length && !pages.length && (
          <p>
            {watch
              ? "No tracked stocks here. Choose Explore and use + to follow a ticker."
              : "No matching company in this filing snapshot."}
          </p>
        )}
        {custom && (
          <button
            className="choice"
            disabled={tracked.length >= 200}
            onClick={() => {
              toggle(symbol);
              switchTo(true);
            }}
          >
            <Plus size={15} /> Track {symbol} as an unverified symbol
          </button>
        )}
      </div>
    </dialog>
  );
}
