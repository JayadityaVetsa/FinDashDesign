// Rebuild the offline research directory without requiring a database server.
import { DuckDBInstance } from "../data/tools/node_modules/@duckdb/node-api/lib/index.js";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const root = "data/sec/";
await mkdir(root, { recursive: true });
const feed =
  "https://huggingface.co/datasets/CyberMax-tools/figurewell-sec-xbrl-financials/resolve/main/data/";
const sources = {
  "company_tickers.parquet":
    "https://raw.githubusercontent.com/dgunning/edgartools/main/edgar/reference/data/company_tickers.parquet",
  "filings.parquet": feed + "filings.parquet",
  "facts.parquet": feed + "facts.parquet",
};
if (!process.argv.includes("--offline")) {
  for (const [file, url] of Object.entries(sources)) {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw Error(file + " download failed " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.toString("ascii", 0, 4) !== "PAR1")
      throw Error("Expected Parquet");
    await writeFile(root + file, bytes);
  }
}
const db = await DuckDBInstance.create(":memory:");
const connection = await db.connect();
const rows = async (sql) =>
  (await connection.runAndReadAll(sql)).getRowObjectsJson();
const tags = [
  "Revenues",
  "RevenueFromContractWithCustomerExcludingAssessedTax",
  "SalesRevenueNet",
  "RevenueFromContractWithCustomerIncludingAssessedTax",
];
const tickers = await rows(
  "select * from 'data/sec/company_tickers.parquet' order by ticker",
);
const [range] = await rows(
  "select min(filed_date) as first_date,max(filed_date) as last_date from 'data/sec/filings.parquet'",
);
const facts = await rows(`
  with annual as (
    select * from 'data/sec/filings.parquet'
    where form='10-K' and fiscal_period='FY' and not amended_later
    qualify row_number() over (partition by cik order by period_end desc, filed_date desc, adsh desc)=1
  )
  select a.cik,a.adsh,a.period_end as latest,a.fiscal_year as fy,f.tag,f.period_end as ending,
    case when min(f.value)=max(f.value) then max(f.value) end as amount
  from annual a join 'data/sec/facts.parquet' f using(adsh,cik)
  where f.taxonomy='us-gaap' and f.duration_quarters=4 and f.uom='USD'
    and f.tag in ('${tags.join("','")}','OperatingIncomeLoss')
    and f.period_end<=a.period_end
  group by all order by a.cik,ending desc
`);
const groups = new Map();
for (const f of facts) {
  if (!groups.has(f.cik)) groups.set(f.cik, new Map());
  const issuer = groups.get(f.cik);
  if (!issuer.has(f.tag)) issuer.set(f.tag, []);
  issuer.get(f.tag).push(f);
}
function snapshot(cik) {
  const g = groups.get(cik);
  if (!g) return [];
  const candidates = tags
    .map((tag) => g.get(tag)?.slice(0, 3))
    .filter(
      (series) =>
        series?.length === 3 &&
        series[0].ending === series[0].latest &&
        series.every((f, i) => {
          const days = i
            ? (Date.parse(series[i - 1].ending) - Date.parse(f.ending)) /
              86400000
            : 365;
          return (
            Number.isFinite(f.amount) &&
            f.amount > 0 &&
            days >= 350 &&
            days <= 378
          );
        }),
    );
  // A narrower revenue component must never outrank the consolidated series.
  const chosen = candidates.find((series) =>
    series.every((f) =>
      tags.every(
        (tag) =>
          (g.get(tag)?.find((x) => x.ending === f.ending)?.amount ?? 0) <=
          f.amount,
      ),
    ),
  );
  if (!chosen) return [];
  const { fy, adsh, latest, tag } = chosen[0];
  if (
    !/^\d{10}-\d{2}-\d{6}$/.test(adsh) ||
    !/^\d{4}$/.test(fy) ||
    Math.abs(Number(fy) - Number(latest.slice(0, 4))) > 1
  )
    return [];
  const income = g
    .get("OperatingIncomeLoss")
    ?.find((x) => x.ending === latest)?.amount;
  return [
    +fy,
    latest,
    adsh,
    tags.indexOf(tag),
    Number.isFinite(income) ? income / 1e6 : null,
    ...chosen.reverse().map((f) => f.amount / 1e6),
  ];
}
const entries = [];
const seen = new Set();
for (const { ticker, name, cik, exchange } of tickers) {
  if (!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(ticker) || !name || !/^\d+$/.test(cik))
    continue;
  if (seen.has(ticker)) throw Error("Duplicate ticker " + ticker);
  seen.add(ticker);
  entries.push([
    ticker,
    name,
    String(Number(cik)),
    exchange ?? "SEC",
    ...snapshot(String(Number(cik))),
  ]);
}
// Reviewed against Item 8 of Apple's 10-K before the next bulk release.
// https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm
const apple = entries.find(
  ([symbol, , cik]) => symbol === "AAPL" && cik === "320193",
);
if (apple && (apple[4] ?? 0) < 2026)
  apple.splice(
    4,
    8,
    2026,
    "2026-09-26",
    "0000320193-26-000026",
    tags.indexOf("RevenueFromContractWithCustomerExcludingAssessedTax"),
    158063,
    391035,
    416161,
    478834,
  );
const modeled = entries.filter((e) => e.length > 4).length;
console.log(
  range,
  { tickers: entries.length, modeled },
  entries.filter((e) => ["ANET", "ORCL", "MSFT", "AAPL"].includes(e[0])),
);
if (entries.length < 9000 || modeled < 2000)
  throw Error("Unexpected coverage drop, retaining current snapshot");
const previous = JSON.parse(
  await readFile("backend/src/main/resources/catalog.json", "utf8"),
);
if (range.last_date < previous.last_date)
  throw Error("Bulk filing coverage moved backwards. Retaining current snapshot.");
const prior = new Map(previous.entries.map((entry) => [entry[0], entry]));
const review = [];
for (const [symbol, , cik, , year, , , , , , , sales] of entries) {
  const old = prior.get(symbol);
  if (!old?.[4] || old[2] !== cik) continue;
  if (!year || year < old[4] || sales > old[11] * 2 || sales < old[11] / 2)
    review.push({ symbol, oldYear: old[4], oldSales: old[11], year, sales });
}
console.log("Review lost models, older reports and large sales changes:", review.length);
await writeFile(root + "review.json", JSON.stringify(review, null, 2));
const output =
  JSON.stringify({ tags, ...range, entries }).replaceAll("],[", "],\n[") + "\n";
console.log(
  "Catalog SHA256",
  createHash("sha256").update(output).digest("hex"),
);
await writeFile("backend/src/main/resources/catalog.json.tmp", output);
await rename(
  "backend/src/main/resources/catalog.json.tmp",
  "backend/src/main/resources/catalog.json",
);
