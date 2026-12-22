import { dcf, dollars, initialValuation, type Page } from "@/lib/research";
export default function ValuationBlock({
  page: p,
  update,
}: {
  page: Page;
  update: (patch: Partial<Page>) => void;
}) {
  const a = p.valuation ?? initialValuation;
  const current = p.cases[p.active];
  const compute = (discount: number, terminal: number) =>
    dcf(p.report.sales[2], current, { ...a, discount, terminal });
  const result = compute(a.discount, a.terminal);
  const fields = [
    ["discount", "Discount rate (WACC)", 2, 25],
    ["terminal", "Terminal growth", 0, 6],
    ["reinvest", "Reinvestment rate", 0, 95],
  ] as const;
  const growths = [a.terminal - 0.5, a.terminal, a.terminal + 0.5];
  return (
    <div className="valuation">
      <p>
        {p.active ? "Alternative" : "Base"} case · {current.growth.toFixed(1)}%
        sales growth · {current.margin.toFixed(1)}% operating margin
      </p>
      <div className="dcf-grid">
        {fields.map(([k, label, min, max]) => (
          <label className="control" key={k}>
            <span>
              {label} <b>{a[k]}%</b>
            </span>
            <input
              type="range"
              aria-label={label}
              min={min}
              max={max}
              step={0.5}
              value={a[k]}
              style={
                {
                  "--fill": (100 * (a[k] - min)) / (max - min) + "%",
                } as React.CSSProperties
              }
              onChange={(e) =>
                update({ valuation: { ...a, [k]: +e.target.value } })
              }
            />
          </label>
        ))}
      </div>
      {result ? (
        <>
          <div className="dcf-grid dcf-values">
            <div>
              Enterprise value<strong>{dollars(result.value)}</strong>
            </div>
            <div>
              Five-year cash flows · PV
              <strong>{dollars(result.explicit)}</strong>
            </div>
            <div>
              Terminal value · PV<strong>{dollars(result.perpetuity)}</strong>
            </div>
          </div>
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>Year</th>
                  {result.flows.map((_, i) => (
                    <th key={i}>{p.report.year + i + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(["cash", "pv"] as const).map((k) => (
                  <tr key={k}>
                    <td>{k === "cash" ? "Free cash flow" : "Present value"}</td>
                    {result.flows.map((f, i) => (
                      <td key={i}>{dollars(f[k])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Enterprise value sensitivity</h3>
          <small>
            Rows vary the discount rate. Columns vary long-term growth.
          </small>
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>WACC / Growth</th>
                  {growths.map((g) => (
                    <th key={g}>{g}%</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[a.discount - 1, a.discount, a.discount + 1].map((r) => (
                  <tr key={r}>
                    <th>{r}%</th>
                    {growths.map((g) => {
                      const x = compute(r, g);
                      return (
                        <td
                          key={g}
                          className={
                            r === a.discount && g === a.terminal
                              ? "highlight"
                              : ""
                          }
                        >
                          {x ? dollars(x.value) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="notice" role="alert">
          {a.discount <= a.terminal
            ? "Set the discount rate above terminal growth."
            : "Choose a positive operating margin and positive projected sales in Scenario model."}
        </p>
      )}
      <details>
        <summary>How to read this model</summary>Illustrative unlevered DCF in
        USD. Each year uses the active scenario’s operating income, a 21%
        assumed tax rate and the share of after-tax profit left after
        reinvestment. Cash flows are discounted at year-end. The perpetuity uses
        year five cash flow × (1 + terminal growth) ÷ (WACC − growth),
        discounted back five years. A dash marks assumptions outside the model
        range. This estimates enterprise value before debt, cash and shares. It
        assumes stable margins and reinvestment.
      </details>
    </div>
  );
}
