import catalog from "../backend/src/main/resources/catalog.json";
import starterReports from "../backend/src/main/resources/filings.json";
import type { Report } from "./research";

export type Company = {
  ticker: string;
  name: string;
  exchange: string;
  cik: string;
  report?: Report;
};
export const coverageEnd = catalog.last_date;
const starters = new Map(starterReports.map((r) => [r.ticker, r]));
export function symbolOf(raw: string) {
  return raw.trim().replace(/^\$/, "").toUpperCase().replaceAll(".", "-");
}
export const validSymbol = (s: string) =>
  typeof s === "string" && /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(s);
function displayName(s: string) {
  return (
    (s === s.toUpperCase()
      ? s.toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase())
      : s
    ).replace(/,? (Inc\.?|Corp\.?|Corporation|Ltd\.?)$/i, "") || s
  );
}
// The bulk format stores one tuple per symbol and omits the financial fields
// when the issuer has no qualifying three-year series.
type Entry = [
  string,
  string,
  string,
  string,
  number,
  string,
  string,
  number,
  number | null,
  number,
  number,
  number,
];
const index = new Map<string, Company>();
for (const row of catalog.entries) {
  const [ticker, title, cik, exchange, year, end, acc, tag, income, a, b, c] =
    row as Entry;
  const prior = starters.get(ticker);
  const seed = prior?.cik === cik ? prior : undefined;
  const name = seed?.name ?? displayName(title);
  const report: Report | undefined = year
    ? {
        ticker,
        name,
        sector: seed?.sector ?? exchange,
        cik,
        year,
        end,
        accession: acc.replaceAll("-", ""),
        source:
          "https://www.sec.gov/Archives/edgar/data/" +
          cik +
          "/" +
          acc.replaceAll("-", "") +
          "/" +
          acc +
          "-index.htm",
        sales: [a, b, c],
        income,
        unit: "USD millions",
        line: catalog.tags[tag],
      }
    : seed;
  index.set(ticker, { ticker, name, cik, exchange, report });
}
for (const report of starterReports)
  if (!index.has(report.ticker))
    index.set(report.ticker, { ...report, exchange: "SEC", report });
const companies = [...index.values()];
export const tickerCount = companies.length;
export const modelCount = companies.filter((c) => c.report).length;
export const companyFor = (raw: string) => index.get(symbolOf(raw));
export const reportFor = (raw: string) => companyFor(raw)?.report;

const searchIndex = companies.map((c) => ({ c, key: c.name.toUpperCase() }));
export function findCompanies(
  raw: string,
  modelsOnly = false,
  exclude = "",
  limit = 10,
) {
  const q = raw.trim().replace(/^\$/, "").toUpperCase();
  const symbol = symbolOf(raw);
  const matches: Company[][] = [[], [], [], [], [], []];
  for (const { c, key } of searchIndex) {
    if (c.ticker === exclude || (!c.report && modelsOnly)) continue;
    const rank =
      c.ticker === symbol
        ? 0
        : key === q
          ? 1
          : c.ticker.startsWith(symbol)
            ? 2
            : key.startsWith(q)
              ? 3
              : key.includes(q)
                ? 4
                : c.ticker.includes(symbol)
                  ? 5
                  : -1;
    if (rank !== -1) matches[rank].push(c);
  }
  return matches
    .flatMap((group) => [
      ...group.filter((c) => c.report),
      ...group.filter((c) => !c.report),
    ])
    .slice(0, limit);
}
