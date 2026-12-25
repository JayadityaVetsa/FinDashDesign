"use client";
import { useState, useRef, useEffect } from "react";
import { Play, Square, Copy } from "lucide-react";
import { CompanyPicker } from "./StockFinder";
import { reportFor } from "@/lib/directory";
import {
  change,
  forecast,
  needsMargin,
  dollars,
  pct,
  starter,
  type Page,
  type Case,
} from "@/lib/research";
import { runCell } from "@/lib/python";

type Props = { page: Page; update: (patch: Partial<Page>) => void };
export function Model({ page: p, update }: Props) {
  const c = p.cases[p.active],
    sales = p.report.sales[2];
  function edit(patch: Partial<Case>) {
    const cases: [Case, Case] = [...p.cases];
    cases[p.active] = {
      ...c,
      ...patch,
      ...(patch.margin !== undefined && { marginConfirmed: true }),
    };
    update({ cases });
  }
  return (
    <>
      <div className="switcher">
        {["Base", "Alternative"].map((name, i) => (
          <button
            key={name}
            aria-pressed={p.active === i}
            onClick={() => update({ active: i as 0 | 1 })}
          >
            {name}
          </button>
        ))}
      </div>
      {(["growth", "margin"] as const).map((k) => (
        <label className="control" key={k}>
          <span>
            {k === "growth" ? "Annual sales growth" : "Operating margin"}{" "}
            <b>
              {k === "margin" && needsMargin(p.report, c)
                ? "Set target"
                : c[k].toFixed(1) + "%"}
            </b>
          </span>
          <input
            type="range"
            style={
              {
                "--fill": ((c[k] + 100) / 200) * 100 + "%",
              } as React.CSSProperties
            }
            min={-100}
            max={100}
            step={0.1}
            value={c[k]}
            onChange={(e) => edit({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {(p.report.income === null || Math.abs(p.report.income) > sales) && (
        <small>
          Reported margin is missing or outside ±100%. Move the slider to set
          your own target for each case.
        </small>
      )}
      <div className="estimate">
        <span>Year 5 operating income</span>
        <strong>
          {needsMargin(p.report, c)
            ? "—"
            : dollars(forecast(sales, c)[4].income)}
        </strong>
        <small>
          Other case ·{" "}
          {needsMargin(p.report, p.cases[1 - p.active])
            ? "—"
            : dollars(forecast(sales, p.cases[1 - p.active])[4].income)}
        </small>
      </div>
      <button
        className="quiet"
        onClick={() =>
          update({
            active: (1 - p.active) as 0 | 1,
            cases: [{ ...c }, { ...c }],
          })
        }
      >
        <Copy size={14} />
        Copy into {p.active ? "base" : "alternative"}
      </button>
      <details>
        <summary>How this works</summary>Each year, sales grow at the rate you
        choose. Operating income equals projected sales times the margin.{" "}
        {p.report.income === null || Math.abs(p.report.income) > sales
          ? "No historical margin is assumed."
          : "The starting margin uses reported operating income divided by sales."}{" "}
        Estimates are editable assumptions.
      </details>
    </>
  );
}
export function Chart({
  page: p,
  onCompare,
}: {
  page: Page;
  onCompare: () => void;
}) {
  const r = p.report;
  const [hover, setHover] = useState<number | null>(null);
  const [showBoth, both] = useState(false);
  const series = (idx: number) => [
    ...r.sales,
    ...forecast(r.sales[2], p.cases[idx]).map((row) => row.revenue),
  ];
  const points = series(p.active),
    other = series(1 - p.active);
  const values = showBoth ? [...points, ...other] : points;
  const low = Math.min(...values),
    high = Math.max(...values);
  const step = Math.max((high - low) / 3.3, high / 24);
  const scale = 10 ** Math.floor(Math.log10(step));
  const unit = Math.ceil(step / scale) * scale;
  const bottom = Math.max(0, Math.floor(low / unit) * unit);
  const x = (i: number) => 61 + i * 72,
    y = (v: number) => 201 - ((v - bottom) * 173) / (unit * 5);
  const path = points.map((v, i) => x(i) + "," + y(v));
  const selected = hover ?? 7;
  return (
    <div className="plot" onMouseLeave={() => setHover(null)}>
      <div className="row">
        <small>Reported and projected sales</small>
        <button
          className="compare-lines"
          aria-pressed={showBoth}
          onClick={() => {
            if (!showBoth) onCompare();
            both(!showBoth);
          }}
        >
          {showBoth ? "Hide other case" : "Compare cases"}
        </button>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <div>
          <div className="big">{dollars(points[selected])}</div>
          <span className="subtle">
            FY {r.year - 2 + selected} ·{" "}
            {selected <= 2
              ? "Reported sales"
              : p.active
                ? "Alternative case"
                : "Base case"}
          </span>
        </div>
        <span className="legend">
          <i /> Reported <i /> Modeled
        </span>
      </div>
      <svg
        viewBox="0 0 596 240"
        role="img"
        aria-label="Annual sales. Use left and right arrows to inspect each year."
        tabIndex={0}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
            e.preventDefault();
            setHover(
              Math.min(
                7,
                Math.max(0, selected + (e.key === "ArrowRight" ? 1 : -1)),
              ),
            );
          }
        }}
      >
        <defs>
          {["mint", "sky"].map((id) => (
            <linearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor={"var(--" + id + ")"} stopOpacity=".22" />
              <stop
                offset="1"
                stopColor={"var(--" + id + ")"}
                stopOpacity=".015"
              />
            </linearGradient>
          ))}
        </defs>
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const val = bottom + n * unit;
          return (
            <g key={n}>
              <path
                d={"M61 " + y(val) + "H565"}
                stroke="var(--edge)"
                strokeDasharray="4 4"
              />
              <text
                x="49"
                y={y(val) + 4}
                fontSize="12"
                fill="var(--muted)"
                textAnchor="end"
              >
                {val >= 1000000
                  ? +(val / 1e6).toFixed(2) + "T"
                  : val >= 1000
                    ? +(val / 1000).toFixed(2) + "B"
                    : val >= 1
                      ? +val.toFixed(2) + "M"
                      : +(val * 1000).toFixed(2) + "K"}
              </text>
            </g>
          );
        })}
        <path
          d={"M61 201 L" + path.slice(0, 3).join(" ") + " V201Z"}
          fill="url(#mint)"
        />
        <path
          d={"M205 201 L" + path.slice(2).join(" ") + " V201Z"}
          fill="url(#sky)"
        />
        <path
          d={"M" + path.slice(0, 3).join(" ")}
          stroke="var(--mint)"
          strokeWidth="3"
          fill="none"
        />
        <path
          d={"M" + path.slice(2).join(" ")}
          stroke="var(--sky)"
          strokeWidth="3"
          strokeDasharray="7 5"
          fill="none"
        />
        {showBoth && (
          <path
            d={
              "M" +
              other
                .map((v, i) => x(i) + "," + y(v))
                .slice(2)
                .join(" ")
            }
            stroke="var(--muted)"
            strokeWidth="2"
            strokeDasharray="3 5"
            fill="none"
          />
        )}
        {points.map((v, i) => {
          const color = i < 3 ? "var(--mint)" : "var(--sky)";
          return (
            <g
              key={i}
              onPointerEnter={() => setHover(i)}
              onClick={() => setHover(i)}
            >
              {i === selected && (
                <circle cx={x(i)} cy={y(v)} r={11} fill={color} opacity=".16" />
              )}
              <circle
                cx={x(i)}
                cy={y(v)}
                r={i === selected ? 6 : 4.5}
                fill={color}
                stroke="var(--panel)"
                strokeWidth={2}
              />
              <text
                x={x(i)}
                y={229}
                textAnchor="middle"
                fill="var(--muted)"
                fontSize="13"
              >
                {r.year - 2 + i}
              </text>
              <rect
                x={x(i) - 35}
                y="0"
                width={70}
                height={212}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>
      <div className="row subtle" aria-live="polite">
        {showBoth && selected > 2 ? (
          <>
            <span>Other case · FY {r.year - 2 + selected}</span>
            <b>{dollars(other[selected])}</b>
          </>
        ) : (
          <span>
            Solid line from the filing · Dashed line from your assumptions
          </span>
        )}
      </div>
    </div>
  );
}
export function Compare({ page: p, update }: Props) {
  const peer =
    reportFor(p.peer) ??
    reportFor(p.report.ticker === "MSFT" ? "AAPL" : "MSFT")!;
  return (
    <>
      <CompanyPicker
        label="Compare with"
        value={peer}
        exclude={p.report.ticker}
        onPick={(r) => update({ peer: r.ticker })}
      />{" "}
      {peer.ticker !== p.peer && (
        <p>Saved peer unavailable. Showing {peer.ticker}.</p>
      )}
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>Fiscal period</th>
              <th>Sales</th>
              <th>Growth</th>
              <th>Margin</th>
            </tr>
          </thead>
          <tbody>
            {[p.report, peer].map((r) => (
              <tr key={r.ticker}>
                <td>
                  <a href={r.source} target="_blank" rel="noreferrer">
                    {r.ticker} · {r.end.slice(0, 7)} ↗
                  </a>
                </td>
                <td>{dollars(r.sales[2])}</td>
                <td>{pct(change(r))}</td>
                <td>
                  {r.income === null
                    ? "—"
                    : ((100 * r.income) / r.sales[2]).toFixed(1) + "%"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        Fiscal periods can differ. A dash means this sample has no verified
        operating income.
      </small>
    </>
  );
}
export function Statements({ page: p }: { page: Page }) {
  const rows = forecast(p.report.sales[2], p.cases[p.active], p.valuation?.tax);
  if (needsMargin(p.report, p.cases[p.active]))
    return <p>Set a target margin in Scenario model to project profits.</p>;
  const fields = {
    revenue: "Sales",
    income: "Operating income",
    tax: "Illustrative tax",
    net: "Profit / cash flow",
    opening: "Opening cash",
    cash: "Closing cash / equity",
  };
  return (
    <>
      <p>
        A simplified five-year model in USD millions. Starts with zero cash.
        Assumes {p.valuation?.tax ?? 21}% tax on positive profit, no debt or
        reinvestment, and all earnings retained as cash. Negative cash shows a
        funding gap.
      </p>
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>{p.active ? "Alternative" : "Base"}</th>
              {rows.map((_, i) => (
                <th key={i}>{p.report.year + i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
              <tr key={k}>
                <td>{fields[k]}</td>
                {rows.map((v, i) => (
                  <td key={i}>
                    {v[k].toLocaleString("en-US", { maximumFractionDigits: 1 })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Year 5 profit sensitivity</summary>
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Growth / margin</th>
                {[-2, 0, 2].map((i) => (
                  <th key={i}>{(p.cases[p.active].margin + i).toFixed(1)}%</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[-2, 0, 2].map((i) => {
                const c = p.cases[p.active],
                  growth = c.growth + i;
                return (
                  <tr key={i}>
                    <td>{growth.toFixed(1)}%</td>
                    {[-2, 0, 2].map((j) => (
                      <td key={j}>
                        {dollars(
                          forecast(
                            p.report.sales[2],
                            {
                              growth,
                              margin: c.margin + j,
                            },
                            p.valuation?.tax,
                          )[4].net,
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
export function Python({ page: p, update }: Props) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const { growth, margin } = p.cases[p.active];
  const inputs = { sales: p.report.sales[2], growth, margin };
  const input = JSON.stringify(inputs);
  useEffect(() => () => ctrl.current?.abort(), []);
  async function execute() {
    const controller = new AbortController();
    ctrl.current = controller;
    setBusy(true);
    setMessage("Starting a fresh Python session…");
    try {
      const output = await runCell(
        p.code,
        inputs,
        AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      );
      if (!controller.signal.aborted) {
        update({
          run: { code: p.code, input, output, runtime: "Pyodide 0.29.3" },
        });
        setMessage("");
      }
    } catch {
      setMessage("Stopped or unavailable. Check the runtime files and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        Python runs on this device with the standard library. Inputs in USD
        millions and percent. Only run code you trust.
      </p>
      <code>
        {Object.entries(inputs)
          .map(([k, v]) => k + " = " + v)
          .join("    ")}
      </code>
      <textarea
        spellCheck={false}
        className="editor"
        aria-label="Python code"
        value={p.code}
        maxLength={20000}
        onChange={(e) => update({ code: e.target.value })}
      />
      <div className="row">
        <button
          className="primary"
          onClick={() => (busy ? ctrl.current?.abort() : execute())}
        >
          {busy ? (
            <>
              <Square size={14} /> Stop
            </>
          ) : (
            <>
              <Play size={14} /> Run Python
            </>
          )}
        </button>
        <button onClick={() => update({ code: starter })}>
          Restore example
        </button>
      </div>
      <div role="status">{message}</div>
      {p.run && (
        <>
          <small>
            {p.run.input !== input || p.run.code !== p.code
              ? "Inputs or code changed · Last output"
              : "Output"}{" "}
            · {p.run.runtime}
          </small>
          <pre>{p.run.output}</pre>
        </>
      )}
    </>
  );
}
