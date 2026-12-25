# How a ticker becomes a research page

Open the company finder with Ctrl or ⌘ + K. Enter a symbol, a company name, or a page title. The plus button tracks a stock without creating a page. The sales sparkline shows three annual observations. Its percentage is the most recent year-over-year sales change. Neither is a stock price. In **Stock watchlist**, add a dated USD price manually. Provider-connected quotes are a separate dashboard feature. An unverified symbol has no associated issuer until it appears in a future directory.

## Data lineage

The committed [catalog](../backend/src/main/resources/catalog.json) is a derived snapshot. Search and initial forecasts work offline once the application is loaded. The importer uses the issuer CIK to join the [EdgarTools ticker mapping](https://github.com/dgunning/edgartools/blob/main/edgar/reference/data/company_tickers.parquet) with the [Figurewell quarterly SEC XBRL extract](https://huggingface.co/datasets/CyberMax-tools/figurewell-sec-xbrl-financials) published as CC0. Source concepts are documented in the [SEC financial statement data sets](https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets). Both inputs are third-party snapshots of public facts. A listing does not establish current tradability. Multiple share classes can refer to the same issuer.

1. Read the latest eligible non-superseded annual 10-K in the downloaded quarters. Select full-year US GAAP amounts in USD from one accession. Keep three distinct consecutive fiscal periods with positive sales, 350–378 days apart. The bulk source standardizes period dates to month ends. Consult the linked filing for exact fiscal dates.
2. Compare common total sales tags. Prefer a complete series that is at least as large as the competing revenue facts across all three periods. Never sum unrelated components or splice accessions. Match operating income to the same filing and latest period. Conflicting duplicate facts are unavailable. Some companies use industry-specific tags, different currencies, non-calendar periods, 20-F or 40-F reports, or have insufficient history. These rules are conservative heuristics. Always verify the filing before relying on a model.
3. Store compact rows with ticker, issuer name, CIK and exchange. Model rows append fiscal year, period end, accession, tag index, operating income and three sales values from oldest to newest in USD millions. Reconstruct SEC links in both [TypeScript](../lib/directory.ts) and [Java](../backend/src/main/java/dev/findash/Filings.java). The ten historical examples in filings.json remain as fallbacks.
4. Use reported operating margin where the editor can represent it. Otherwise withhold profit and valuation outputs until a target margin is entered for each case, including legacy snapshots. Growth and DCF settings are editable examples. Enterprise value is the discounted sum of five modeled cash flows plus a perpetuity. The optional bridge adds excess cash and subtracts debt before dividing by diluted shares. These inputs are manual. The model omits other claims and actual capital expenditure.
5. Existing pages retain their historical inputs and assumptions. **What changed? → Check snapshot** offers a separate copy if an updated filing is available. Existing comparisons resolve the selected peer against the installed catalog. Compare the displayed periods.

## Refresh all issuers

Use Node 22.13+ from the project root. The optional DuckDB tool installs into the ignored data directory. A browser or production server does not need it.

```powershell
npm run catalog:setup
npm run catalog:refresh
npm test
npm run build
```

The [batch job](../scripts/catalog.mjs) downloads three public Parquet files, prints date coverage, row counts, sample rows and a digest, then atomically replaces the generated JSON after minimum coverage checks. No login, SEC API key or individual symbol edit is needed. Use `npm run catalog:refresh -- --offline` to reproduce from the downloaded files in `data/sec`. Run it when a new quarterly extract is available. Review the diff, update reference expectations when the underlying filings change, and rebuild the web app and Java service together. The monthly GitHub workflow builds a review artifact without committing changes. Its review.json flags missing or older models and sales moves above 2× or below half the previous value for the same issuer and symbol. A backwards bulk cutoff stops the import. The bulk cutoff describes the third-party extract. The importer supplements older extracts with [Apple FY2026 Item 8](https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm) until the feed includes FY2026 or newer. This row uses the actual fiscal end.

For the initial snapshot, inspect [Arista’s FY2025 10-K](https://www.sec.gov/Archives/edgar/data/1596532/000159653226000013/anet-20251231.htm) and [Oracle’s FY2026 10-K](https://www.sec.gov/Archives/edgar/data/1341439/000119312526277521/orcl-20260531.htm). The respective three-year sales series in USD millions are 5,860.2 / 7,003.1 / 9,005.7 and 52,961 / 57,399 / 67,357. The filing windows end in different months. These checks cover two examples, not a manual audit of every issuer.
