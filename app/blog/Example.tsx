"use client";
import { useState } from "react";
import type { ArticleSlug } from "@/lib/blog";
import { calculators } from "./calculators";

export default function Example({ slug }: { slug: ArticleSlug }) {
  const calculator = calculators[slug];
  const defaults = calculator?.inputs.map(([, value]) => String(value)) ?? [];
  const [values, setValues] = useState(defaults);
  if (!calculator) return null;
  const result = values.every((v) => v.trim() && Number.isFinite(Number(v)))
    ? calculator.result(values.map(Number))
    : "Fill in each field to calculate.";
  return (
    <div className="mt-7 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Try your own numbers</h3>
        <button
          className="cursor-pointer text-sm underline"
          onClick={() => setValues(defaults)}
        >
          Reset example
        </button>
      </div>
      <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
        {calculator.formula}
      </p>
      <div className="my-5 flex flex-wrap gap-4">
        {calculator.inputs.map(([label], i) => (
          <label
            className="flex min-w-36 flex-1 flex-col justify-end gap-2 text-sm"
            key={label}
          >
            {label}
            <input
              type="number"
              step="any"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] p-3 text-base"
              value={values[i]}
              onChange={(e) =>
                setValues(values.map((v, j) => (j === i ? e.target.value : v)))
              }
            />
          </label>
        ))}
      </div>
      <output className="block text-lg font-semibold tabular-nums text-[var(--accent-blue)]">
        {result.includes("∞") ? "Result outside calculator range." : result}
      </output>
    </div>
  );
}
