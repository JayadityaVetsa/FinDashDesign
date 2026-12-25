import { companyFor, reportFor, validSymbol } from "./directory";
import reports from "../backend/src/main/resources/filings.json";

export type Report = (typeof reports)[number];
export const library = reports;
export const change = (r: Report) => (r.sales[2] / r.sales[1] - 1) * 100;
export function dollars(m: number) {
  const n = Math.abs(m);
  const [v, u] =
    n >= 1e6
      ? [n / 1e6, "T"]
      : n >= 1000
        ? [n / 1000, "B"]
        : n >= 1 || !n
          ? [n, "M"]
          : n >= 0.001
            ? [n * 1000, "K"]
            : [n * 1e6, ""];
  return (m < 0 ? "−$" : "$") + v.toFixed(2) + u;
}
export const pct = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
export const blocks = [
  "Chart",
  "Model",
  "Notes",
  "Compare",
  "Python",
  "Statements",
  "Valuation",
  "Checklist",
] as const;
export type BuiltIn = (typeof blocks)[number];
export type Block = BuiltIn | `Text-${string}`;
type TextBlock = { title: string; body: string };
function isTextKey(k: unknown): k is `Text-${string}` {
  return typeof k === "string" && /^Text-[a-f0-9-]{36}$/.test(k);
}
export function blockOrder(p: Page): Block[] {
  return p.layoutVersion === 2 || p.order.includes("Chart")
    ? p.order
    : ["Chart", ...p.order];
}
function validTextBlocks(p: Page) {
  if (p.layoutVersion !== undefined && p.layoutVersion !== 2) return false;
  if (
    p.texts !== undefined &&
    (!p.texts || typeof p.texts !== "object" || Array.isArray(p.texts))
  )
    return false;
  const extras = Object.entries(p.texts ?? {});
  return (
    extras.length <= 30 &&
    extras.every(
      ([k, v]) =>
        isTextKey(k) &&
        p.order.includes(k) &&
        v &&
        typeof v.title === "string" &&
        v.title.length <= 80 &&
        typeof v.body === "string" &&
        v.body.length <= 20000,
    ) &&
    p.order.every(
      (k) => blocks.includes(k as BuiltIn) || (isTextKey(k) && !!p.texts?.[k]),
    )
  );
}
export type Case = {
  growth: number;
  margin: number;
  marginConfirmed?: boolean;
};
export function needsMargin(r: Report, c: Case) {
  return (
    (r.income === null || Math.abs(r.income) > r.sales[2]) && !c.marginConfirmed
  );
}
export const starter = `# Values are in USD millions. Edit and run this example.
for year in range(1, 6):
    projected = sales * (1 + growth / 100) ** year
    profit = projected * margin / 100
    print(f"Year {year}   Sales \${projected:,.1f}M   Operating income \${profit:,.1f}M")`;
export type Page = {
  id: string;
  title: string;
  report: Report;
  note: string;
  code: string;
  order: Block[];
  layoutVersion?: 2;
  texts?: Record<string, TextBlock>;
  pinned?: boolean;
  archived?: boolean;
  cover?: "lake" | "dusk" | "coast" | "plain";
  tasks?: { label: string; done: boolean }[];
  peer: string;
  valuation?: Valuation;
  active: 0 | 1;
  cases: [Case, Case];
  watched: boolean;
  run?: { code: string; input: string; output: string; runtime: string };
};
export type Tracked = { ticker: string; price?: number; date?: string };
export type Book = { pages: Page[]; selected: string; tracked?: Tracked[] };
function validTracked(items: Tracked[]) {
  return (
    Array.isArray(items) &&
    items.length <= 200 &&
    items.every(
      (x) =>
        x &&
        validSymbol(x.ticker) &&
        ((x.price === undefined && x.date === undefined) ||
          (typeof x.price === "number" &&
            Number.isFinite(x.price) &&
            x.price > 0 &&
            x.price < 1e12 &&
            typeof x.date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(x.date) &&
            Number.isFinite(Date.parse(x.date)) &&
            new Date(x.date).toISOString().slice(0, 10) === x.date)),
    ) &&
    new Set(items.map((x) => x.ticker)).size === items.length
  );
}
export function page(report: Report): Page {
  const margin =
    report.income === null || Math.abs(report.income) > report.sales[2]
      ? 0
      : Math.round((report.income / report.sales[2]) * 1000) / 10;
  return {
    id: report.ticker,
    title: report.name,
    report,
    note: "",
    code: starter,
    peer: report.ticker === "MSFT" ? "AAPL" : "MSFT",
    active: 0,
    cases: [
      { growth: 5, margin },
      { growth: 10, margin },
    ],
    order: ["Model", "Notes"],
    watched: false,
  };
}
export function blank(): Book {
  return { pages: [page(reportFor("AAPL") ?? reports[0])], selected: "AAPL" };
}
export function validBook(value: unknown): value is Book {
  if (
    !value ||
    typeof value !== "object" ||
    !("pages" in value) ||
    !Array.isArray(value.pages) ||
    !("selected" in value)
  )
    return false;
  const pages: Page[] = value.pages;
  return (
    (!("tracked" in value) || validTracked(value.tracked as Tracked[])) &&
    pages.length <= 100 &&
    pages.some((p) => p?.id === value.selected && !p?.archived) &&
    new Set(pages.map((p) => p?.id)).size === pages.length &&
    pages.every(
      (p) =>
        p &&
        typeof p.watched === "boolean" &&
        (p.archived === undefined || typeof p.archived === "boolean") &&
        (p.pinned === undefined || typeof p.pinned === "boolean") &&
        (p.cover === undefined ||
          ["lake", "dusk", "coast", "plain"].includes(p.cover)) &&
        (p.tasks === undefined ||
          (Array.isArray(p.tasks) &&
            p.tasks.length <= 50 &&
            p.tasks.every(
              (t) =>
                t &&
                typeof t.label === "string" &&
                t.label.length <= 300 &&
                typeof t.done === "boolean",
            ))) &&
        [p.id, p.title, p.code, p.note].every(
          (v) => typeof v === "string" && v.length <= 25000,
        ) &&
        validSymbol(p.peer) &&
        (p.valuation === undefined || validValuation(p.valuation)) &&
        p.report &&
        typeof p.report.source === "string" &&
        validSymbol(p.report.ticker) &&
        /^\d{1,10}$/.test(p.report.cik) &&
        (companyFor(p.report.ticker)?.cik ?? p.report.cik) === p.report.cik &&
        p.report.source.startsWith(
          "https://www.sec.gov/Archives/edgar/data/" + p.report.cik + "/",
        ) &&
        p.report.unit === "USD millions" &&
        /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(
          p.report.source,
        ) &&
        typeof p.report.name === "string" &&
        typeof p.report.end === "string" &&
        typeof p.report.cik === "string" &&
        typeof p.report.line === "string" &&
        typeof p.report.accession === "string" &&
        typeof p.report.sector === "string" &&
        Number.isInteger(p.report.year) &&
        Array.isArray(p.report.sales) &&
        p.report.sales.length === 3 &&
        p.report.sales.every((x) => Number.isFinite(x) && x > 0) &&
        (p.report.income === null || Number.isFinite(p.report.income)) &&
        (p.active === 0 || p.active === 1) &&
        Array.isArray(p.cases) &&
        p.cases.length === 2 &&
        p.cases.every(
          (c) =>
            c &&
            Number.isFinite(c.growth) &&
            Math.abs(c.growth) <= 100 &&
            (c.marginConfirmed === undefined ||
              typeof c.marginConfirmed === "boolean") &&
            Number.isFinite(c.margin) &&
            Math.abs(c.margin) <= 100,
        ) &&
        Array.isArray(p.order) &&
        validTextBlocks(p) &&
        new Set(p.order).size === p.order.length &&
        (!p.run ||
          [p.run.code, p.run.input, p.run.output, p.run.runtime].every(
            (x) => typeof x === "string",
          )),
    )
  );
}
export function forecast(sales: number, c: Case, taxRate = 21) {
  let cash = 0;
  return Array.from({ length: 5 }, (_, i) => {
    const revenue = sales * (1 + c.growth / 100) ** (i + 1);
    const income = (revenue * c.margin) / 100;
    const tax = Math.max(0, income * (taxRate / 100));
    const net = income - tax;
    const opening = cash;
    cash += net;
    return { revenue, income, tax, net, opening, cash };
  });
}
export function parsePrices(csv: string) {
  const rows = csv.trim().split(/\r?\n/);
  if (
    rows.shift()?.trim().toLowerCase() !== "ticker,price,date,currency" ||
    !rows.length ||
    rows.length > 500
  )
    throw Error("Use ticker,price,date,currency and 1–500 data rows.");
  const seen = new Set<string>();
  return rows.map((line, i) => {
    const [ticker, raw, date, currency, ...rest] = line
      .split(",")
      .map((s) => s.trim().toUpperCase());
    const price = Number(raw);
    if (
      rest.length ||
      !/^[A-Z0-9.-]{1,20}$/.test(ticker) ||
      !/^\d{1,12}(\.\d{1,8})?$/.test(raw) ||
      price <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date > new Date().toISOString().slice(0, 10) ||
      currency !== "USD" ||
      seen.has(ticker)
    )
      throw Error(
        "Check row " +
          (i + 2) +
          ". Use unique tickers, positive USD prices and valid past or current dates.",
      );
    seen.add(ticker);
    return { ticker, price, date };
  });
}

export const templates = [
  {
    id: "research",
    label: "Company research",
    detail: "Explore a filing and record your thesis.",
    order: ["Model", "Notes"],
  },
  {
    id: "pitch",
    label: "Stock pitch",
    detail: "Test a thesis, value two cases and export your pitch.",
    order: ["Model", "Notes", "Valuation", "Compare", "Checklist"],
  },
  {
    id: "memo",
    label: "Investment memo",
    detail: "Compare a peer and work through a checklist.",
    order: ["Notes", "Checklist", "Compare", "Model"],
  },
  {
    id: "model",
    label: "Forecast lab",
    detail: "Forecast sales, value cash flows and run Python.",
    order: ["Model", "Valuation", "Statements", "Python", "Notes"],
  },
] as const;
export const defaultTasks = [
  "Read the latest annual report",
  "Compare sales with a competitor",
  "Write down one risk to the forecast",
];
export function fromTemplate(report: Report, templateId: string): Page {
  const template = templates.find((t) => t.id === templateId) ?? templates[0];
  const next = page(report);
  next.order = [...template.order];
  if (template.id !== "research")
    next.title = report.name + " · " + template.label;
  if (template.id === "pitch") {
    next.note =
      "Thesis — What might the market be missing?\n\nEvidence — Cite the filing and explain the driver.\n\nCatalyst — What could change and when?\n\nDownside — What would disprove your thesis?";
    next.tasks = [
      "Verify the filing and fiscal year",
      "Explain the gap between both cases",
      "Check the peer and downside risk",
      "Export the pitch for review",
    ].map((label) => ({ label, done: false }));
    next.cover = "coast";
  }
  if (template.id === "memo") {
    next.note =
      "Investment thesis\n\nEvidence from the filing\n\nRisks and open questions\n";
    next.tasks = defaultTasks.map((label) => ({ label, done: false }));
    next.cover = "dusk";
  }
  if (template.id === "model") next.cover = "coast";
  return next;
}

export type Valuation = {
  discount: number;
  terminal: number;
  reinvest: number;
  tax?: number;
  cash?: number;
  debt?: number;
  shares?: number;
};
export const initialValuation: Valuation = {
  discount: 10,
  terminal: 2.5,
  reinvest: 30,
};
export function validValuation(a: Valuation) {
  return (
    !!a &&
    Number.isFinite(a.discount) &&
    a.discount >= 2 &&
    a.discount <= 25 &&
    Number.isFinite(a.terminal) &&
    a.terminal >= 0 &&
    a.terminal <= 6 &&
    Number.isFinite(a.reinvest) &&
    a.reinvest >= 0 &&
    a.reinvest <= 95 &&
    [a.tax, a.cash, a.debt, a.shares].every(
      (x) => x === undefined || (Number.isFinite(x) && x >= 0 && x <= 1e12),
    ) &&
    (a.tax ?? 21) < 100 &&
    (a.shares === undefined || a.shares > 0)
  );
}
export function dcf(sales: number, c: Case, a: Valuation) {
  if (
    !validValuation(a) ||
    a.discount <= a.terminal ||
    c.margin <= 0 ||
    sales <= 0 ||
    c.growth <= -100
  )
    return null;
  const r = a.discount / 100,
    g = a.terminal / 100;
  const flows = forecast(sales, c, a.tax).map(({ net }, i) => {
    const cash = net * (1 - a.reinvest / 100);
    return { cash, pv: cash / (1 + r) ** (i + 1) };
  });
  const explicit = flows.reduce((sum, x) => sum + x.pv, 0);
  const perpetuity = (flows[4].pv * (1 + g)) / (r - g);
  const value = explicit + perpetuity;
  const equity =
    a.cash !== undefined && a.debt !== undefined
      ? value + a.cash - a.debt
      : null;
  const perShare = equity !== null && a.shares ? equity / a.shares : null;
  return { flows, explicit, perpetuity, value, equity, perShare };
}
