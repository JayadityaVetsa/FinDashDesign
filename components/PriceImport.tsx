"use client";
import { useEffect, useRef, useState } from "react";
import { usePortfolio } from "@/lib/UserContext";
import { parsePrices } from "@/lib/research";
import { apiRequest } from "@/lib/httpClient";

type Run = {
  status: string;
  result?: {
    metrics: {
      value?: number;
      gain?: number;
      weights?: Record<string, number>;
    };
    missing: string[];
  };
  alerts?: string[];
};
export default function PriceImport() {
  const { userId, holdings, setHoldings } = usePortfolio();
  const [csv, setCsv] = useState("ticker,price,date,currency\n");
  const [preview, setPreview] = useState<ReturnType<typeof parsePrices>>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  function review() {
    try {
      const prices = parsePrices(csv);
      if (
        prices.some(
          (x) =>
            !holdings.some((h) => h.ticker.trim().toUpperCase() === x.ticker),
        )
      )
        throw Error(
          "Add each symbol to the portfolio before importing prices.",
        );
      setPreview(prices);
      setMessage("");
    } catch (e) {
      setPreview([]);
      setMessage((e as Error).message);
    }
  }
  function apply() {
    setHoldings(
      holdings.map((h) => {
        const match = preview.find(
          (row) => row.ticker === h.ticker.trim().toUpperCase(),
        );
        return match
          ? { ...h, manualPrice: match.price, pricedOn: match.date }
          : h;
      }),
    );
    setPreview([]);
    setMessage("Applied dated prices.");
  }
  async function calculate() {
    const revision = Date.now(),
      positions = holdings
        .filter((h) => h.quantity > 0)
        .map((h) => ({
          ticker: h.ticker.trim().toUpperCase(),
          quantity: h.quantity,
          cost: h.avgCost,
          price: h.manualPrice,
          alertAbove:
            h.pricedOn === new Date().toISOString().slice(0, 10)
              ? h.alertAbove
              : undefined,
        }));
    if (!positions.length) {
      setMessage("Add at least one holding first.");
      return;
    }
    const controller = new AbortController();
    ctrl.current = controller;
    let socket: WebSocket | undefined;
    setBusy(true);
    setMessage("Submitting…");
    try {
      const body = {
        requestKey: crypto.randomUUID(),
        snapshot: "manual-" + revision,
        revision,
        positions,
      };
      const submit = () =>
        apiRequest<{ id: string; ticket?: string; events?: string }>(
          "analysis/runs",
          "POST",
          body,
          userId,
        );
      const job = await submit().catch((e) => {
        if (e instanceof TypeError) return submit();
        throw e;
      });
      setMessage("Calculating dated positions…");
      if (job.events && job.ticket) {
        socket = new WebSocket(job.events);
        socket.onopen = () => socket?.send(job.ticket!);
        controller.signal.addEventListener("abort", () => socket?.close());
      }
      for (let i = 0; i < 20 && !controller.signal.aborted; i++) {
        const run = await apiRequest<Run>(
          "analysis/runs?id=" + job.id,
          "GET",
          undefined,
          userId,
        );
        if (run.status === "failed")
          throw Error("Run failed. Check the local dead-letter queue.");
        if (run.result) {
          const { metrics, missing } = run.result;
          setMessage(
            missing.length
              ? "Missing prices for " + missing.join(", ")
              : "Snapshot · $" +
                  metrics.value?.toFixed(2) +
                  " value · $" +
                  metrics.gain?.toFixed(2) +
                  " unrealized gain · " +
                  Object.entries(metrics.weights ?? {})
                    .map(
                      ([symbol, w]) =>
                        symbol + " " + (100 * w).toFixed(1) + "%",
                    )
                    .join(", ") +
                  (run.alerts?.length
                    ? " · Crossed above target: " + run.alerts.join(", ")
                    : ""),
          );
          return;
        }
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 1500);
          if (socket)
            socket.onmessage = (e) => {
              if (e.data === job.id) {
                clearTimeout(timer);
                resolve();
              }
            };
        });
      }
      setMessage("The run is still pending.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      socket?.close();
      setBusy(false);
    }
  }
  return (
    <details className="mb-4 rounded-xl bg-[var(--bg-card)] p-4 text-sm">
      <summary className="cursor-pointer font-medium">
        Manual prices & portfolio analysis
      </summary>
      <p className="my-2">
        Add positions in a portfolio widget. Paste dated USD prices or choose a
        CSV. These values apply when a feed is disconnected.
      </p>
      <input
        type="file"
        aria-label="Price CSV"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            setPreview([]);
            if (file.size > 64000) {
              setMessage("Choose a file under 64 KB.");
              return;
            }
            setCsv(await file.text());
          }
        }}
      />
      <textarea
        className="w-full p-3 my-2 h-24 border rounded font-mono"
        aria-label="Dated prices"
        value={csv}
        onChange={(e) => {
          setCsv(e.target.value);
          setPreview([]);
        }}
      />
      <div className="flex gap-4">
        <button onClick={review}>Preview prices</button>
        <button disabled={busy} onClick={calculate}>
          Run local analysis
        </button>
      </div>
      {preview.length > 0 && (
        <>
          <ul>
            {preview.map((x) => (
              <li key={x.ticker}>
                {x.ticker} · USD {x.price} · {x.date}
              </li>
            ))}
          </ul>
          <button className="underline" onClick={apply}>
            Apply {preview.length} prices
          </button>
        </>
      )}
      <p role="status" className="mt-2">
        {message}
      </p>
      <p className="mt-3 text-xs">
        Targets compare successive local runs with prices dated today. No checks
        run while you are away.
      </p>
      {holdings
        .filter((h) => h.ticker)
        .map((h) => (
          <div key={h.id} className="flex flex-wrap gap-3 items-center mt-3">
            <span>
              {h.ticker} ·{" "}
              {h.manualPrice
                ? "$" + h.manualPrice + " on " + h.pricedOn
                : "No manual price"}
            </span>
            <label>
              Alert above ${" "}
              <input
                className="w-28 rounded border p-1"
                type="number"
                min="0"
                step="any"
                value={h.alertAbove ?? ""}
                onChange={(e) =>
                  setHoldings(
                    holdings.map((a) =>
                      a.id === h.id
                        ? { ...a, alertAbove: +e.target.value || undefined }
                        : a,
                    ),
                  )
                }
              />
            </label>
          </div>
        ))}
    </details>
  );
}
