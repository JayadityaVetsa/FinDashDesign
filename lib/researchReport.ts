import {
  blockOrder,
  change,
  dcf,
  forecast,
  initialValuation,
  needsMargin,
  pct,
  type Page,
} from "./research";

export function researchReport(p: Page) {
  const r = p.report;
  const order = blockOrder(p);
  const a = p.valuation ?? initialValuation;
  const history = r.sales.map((sales, i) => [
    "Reported",
    r.year - 2 + i,
    sales,
    i === 2 ? r.income : null,
  ]);
  const cases = p.cases.map((c, i) => {
    const name = i ? "Alternative" : "Base";
    const missing = needsMargin(r, c);
    const rows = forecast(r.sales[2], c, a.tax).map((x, j) => [
      name,
      r.year + j + 1,
      x.revenue,
      missing ? null : x.income,
    ]);
    const value =
      !missing && order.includes("Valuation") ? dcf(r.sales[2], c, a) : null;
    return {
      name,
      rows,
      growth: c.growth,
      margin: missing ? null : c.margin,
      value,
    };
  });
  const notes = order.flatMap((k) => {
    if (k === "Notes" && p.note.trim())
      return [{ title: "Research notes", body: p.note }];
    const text = p.texts?.[k];
    return text ? [text] : [];
  });
  const source =
    r.ticker +
    " · FY " +
    r.year +
    " Form 10-K · Sales growth " +
    pct(change(r));
  const method = order.includes("Valuation")
    ? "Illustrative DCF · " +
      (a.tax ?? 21) +
      "% tax · " +
      a.reinvest +
      "% reinvestment · " +
      a.discount +
      "% discount rate · " +
      a.terminal +
      "% terminal growth" +
      (a.cash !== undefined && a.debt !== undefined
        ? " · Excess cash $" +
          a.cash +
          "M · Debt $" +
          a.debt +
          "M" +
          (a.shares ? " · Diluted shares " + a.shares + "M" : "")
        : "")
    : "";
  const header = [
    "Series",
    "Fiscal year",
    "Sales (USD M)",
    "Operating income (USD M)",
  ];
  const rows = [...history, ...cases.flatMap((x) => x.rows)];
  const csv = [header, ...rows].map((row) => row.join(",")).join("\r\n");
  const summary = cases.map(
    ({ name, growth, margin, value }) =>
      name +
      " · " +
      growth +
      "% growth · " +
      (margin === null ? "Margin unset" : margin + "% margin") +
      (value
        ? " · Enterprise $" +
          value.value.toFixed(2) +
          "M" +
          (value.equity === null
            ? ""
            : " · Equity $" + value.equity.toFixed(2) + "M") +
          (value.perShare === null
            ? ""
            : " · $" + value.perShare.toFixed(2) + " per share")
        : method
          ? " · Valuation unavailable"
          : ""),
  );
  const markdown = [
    "# " + p.title,
    source,
    r.source,
    ...notes.map((n) => "## " + n.title + "\n\n" + n.body),
    "## Reported results and illustrative scenarios",
    ...summary,
    method,
    [header, header.map(() => "---"), ...rows]
      .map((row) => "| " + row.join(" | ") + " |")
      .join("\n"),
    "Educational model. Forecasts are assumptions.",
  ].join("\n\n");
  return { source, notes, history, cases, summary, method, markdown, csv };
}
