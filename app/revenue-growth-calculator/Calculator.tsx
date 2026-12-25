"use client";
import { useState } from "react";

const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export default function Calculator() {
  const [sales, setSales] = useState("100");
  const [rate, setRate] = useState("10");
  const valid = Number(sales) > 0 && rate !== "" && Number(rate) >= -100;
  const values = Array.from({ length: 5 }, (_, i) =>
    Number(sales) * (1 + Number(rate) / 100) ** (i + 1));
  return <section aria-label="Revenue forecast" className="my-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Starting sales ($ millions)
        <input className="mt-1 block w-full rounded-lg border border-[var(--border)] p-2" type="number" min="0" step="any" value={sales} onChange={e => setSales(e.target.value)} />
      </label>
      <label>Annual growth (%)
        <input className="mt-1 block w-full rounded-lg border border-[var(--border)] p-2" type="number" min="-100" step="any" value={rate} onChange={e => setRate(e.target.value)} />
      </label>
    </div>
    <div aria-live="polite" className="mt-5 space-y-2 tabular-nums">
      {valid && values.every(Number.isFinite) ? values.map((v,i) =>
        <div key={i} className="flex items-center gap-4">
          <span>Year {i+1}</span>
          <div className="flex-1"><div className="h-2 rounded bg-blue-500" style={{ width: (v / Math.max(...values, Number(sales))) * 100 + "%" }} /></div>
          <strong className="min-w-24 text-right">${format.format(v)}M</strong>
        </div>
      ) : <p>Enter positive sales and a rate of at least −100% within the calculator’s numeric range.</p>}
    </div>
  </section>;
}
