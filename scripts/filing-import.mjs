import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Extract three full fiscal years from a single SEC filing, including any
// comparative restatement in that filing. Never splice in a different accession.
export function extract(facts, prior, source, tag) {
  const match = source.match(
    /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/(\d+)\/(\d{18})\/[\w.-]+\.htm$/,
  );
  if (!match || match[1] !== prior.cik || String(facts.cik) !== prior.cik)
    throw Error("Company ID mismatch");
  const accession = match[2];
  const annual = (name) => {
    const rows = facts.facts?.["us-gaap"]?.[name]?.units?.USD ?? [];
    const byEnd = new Map();
    for (const f of rows) {
      if (
        f.accn?.replaceAll("-", "") !== accession ||
        !["10-K", "10-K/A"].includes(f.form) ||
        !Number.isFinite(f.val)
      )
        continue;
      const days = (Date.parse(f.end) - Date.parse(f.start)) / 86400000 + 1;
      if (!(days >= 350 && days <= 378)) continue;
      const duplicate = byEnd.get(f.end);
      if (duplicate && (duplicate.val !== f.val || duplicate.start !== f.start))
        throw Error("Ambiguous fiscal period");
      byEnd.set(f.end, f);
    }
    return [...byEnd.values()].sort((a, b) => a.end.localeCompare(b.end));
  };
  const periods = annual(tag).slice(-3);
  if (
    periods.length !== 3 ||
    periods.some(
      (f, i) =>
        f.val <= 0 ||
        !Number.isInteger(f.fy) ||
        !f.filed ||
        (i > 0 &&
          Date.parse(f.start) - Date.parse(periods[i - 1].end) !== 86400000),
    )
  )
    throw Error("Three contiguous positive annual USD facts required");
  const last = periods[2];
  const income = annual("OperatingIncomeLoss").find(
    (f) => f.end === last.end && f.start === last.start,
  );
  return {
    ...prior,
    source,
    accession,
    line: tag,
    year: last.fy,
    end: last.end,
    income: income ? income.val / 1e6 : null,
    sales: periods.map((f) => f.val / 1e6),
    filed: last.filed,
    periods: periods.map(({ start, end }) => ({ start, end })),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [ticker, source, tag, path] = process.argv.slice(2);
  const file = new URL(
    "../backend/src/main/resources/filings.json",
    import.meta.url,
  );
  const library = JSON.parse(await readFile(file, "utf8"));
  const prior = library.find((x) => x.ticker === ticker);
  if (!prior || !source || !tag)
    throw Error(
      "Use TICKER, filing URL, revenue tag and optional Company Facts JSON path.",
    );
  let data;
  if (path) data = JSON.parse(await readFile(path, "utf8"));
  else {
    const contact = process.env.SEC_CONTACT;
    if (!contact?.includes("@"))
      throw Error("Set SEC_CONTACT to a contact email for the SEC user agent.");
    const r = await fetch(
      "https://data.sec.gov/api/xbrl/companyfacts/CIK" +
        prior.cik.padStart(10, "0") +
        ".json",
      {
        headers: { "User-Agent": "FinDash " + contact },
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!r.ok)
      throw Error("SEC unavailable (" + r.status + "). No data changed.");
    data = await r.json();
  }
  const candidate = extract(data, prior, source, tag);
  // Print a review candidate. Publishing a new snapshot is a separate, reviewed edit.
  process.stdout.write(JSON.stringify(candidate, null, 2) + "\n");
}
