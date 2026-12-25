# FinDash

**Your free workspace for stock research.** Bring a question, a ticker and a few assumptions. Keep the source report, a five-year forecast, comparisons, executable Python and your investment memo on the same page.

[Open FinDash](https://fin-dash-design-ad43.vercel.app) · [Revenue growth calculator](https://fin-dash-design-ad43.vercel.app/revenue-growth-calculator) · [Try Arista](https://fin-dash-design-ad43.vercel.app/?company=ANET) · [Try Oracle](https://fin-dash-design-ad43.vercel.app/?company=ORCL) · [Watch the walkthrough](docs/walkthrough.webm) · [Read the benchmarks](bench/README.md)

![Company research page showing reported sales, a five-year forecast and editable scenario assumptions](docs/workspace.png)

Practice a stock pitch in the [interactive demo](https://fin-dash-design-ad43.vercel.app/demo). It uses separate browser storage. In your notebook, choose **New page → Stock pitch**, cite the filing, compare cases and use **Export page** for print/PDF, Markdown, CSV or the full page JSON. Review notes before sharing. The [sample portfolio](https://fin-dash-design-ad43.vercel.app/demo/portfolio) remains available.

## Start with a question

**What would have to happen for Arista’s sales to double in five years?**

1. Open [ANET](https://fin-dash-design-ad43.vercel.app/?company=ANET). Check **What changed?** and follow the SEC link to verify reported sales.
2. Select **Alternative**, set growth to 15%, and choose **Compare cases**. The solid line shows historical figures. The dashed line shows the consequences of your assumptions.
3. Use **Add block** to insert a DCF valuation and peer comparison. Search for ORCL. Check the fiscal periods before comparing growth rates.
4. Add a **Text section** for risks and another for evidence. Drag the handles to arrange the memo, or focus a handle and press ↑ or ↓. Type `/` on an empty research notes line to open the block menu.
5. Press Ctrl/⌘ K to find a company or page. Use **+** to follow a symbol. The watchlist shows annual sales growth and separate, manually dated USD prices.

The research workspace opens without a login or provider key. A guest draft belongs to the current browser profile. Sign in and use **Account sync** to copy a page, then pin a saved model to a customizable dashboard. New accounts can start with research, a forecast lab or portfolio tracking.

<p align="center"><img src="docs/stocks.png" width="33%" alt="Search results with annual growth and watchlist controls"/> <img src="docs/dcf.png" width="63%" alt="Five-year cash flows and discount-rate sensitivity for Arista"/></p>

## Why I built it this way

I wanted a notebook where changing one assumption updates every calculation that uses it. I also wanted a student to open a real filing without paying for market data or handing a server their Python code. Those constraints shaped the architecture.

```mermaid
flowchart TB
  F["Public ticker and SEC XBRL extracts"] --> B["Node.js + DuckDB batch import"]
  B --> C["Versioned filing catalog"]
  C --> UI["Next.js research workspace"]
  UI --> P["Sandboxed Python worker"]
  UI --> LS["Guest browser storage"]
  UI --> API["Next.js API routes"]
  API --> PG[("PostgreSQL / Neon")]
  API -. optional quotes .-> M["User-connected market provider"]
  subgraph Analytics["Optional Spring Boot stack"]
    S["Java API + calculation strategies"] --> DB[("Run ledger + transactional outbox")]
    DB --> D["Dispatcher"]
    D --> Q["SQS / local ElasticMQ"]
    Q --> W["Idempotent worker"]
    Q -. retry limit .-> DLQ["Dead-letter queue"]
    W --> DB
    S --> R[("Redis filing cache")]
  end
  C --> S
  API -. signed portfolio requests .-> S
  W -. WebSocket completion .-> UI
```

| Decision | Why it fits | Trade-off |
| --- | --- | --- |
| [One shared filing catalog](docs/catalog.md) | A batch job joins issuers by CIK and selects comparable annual facts from a single filing. Search and scenario edits avoid a network request per keystroke. Java and TypeScript read the same artifact. | The catalog is a dated snapshot. Refreshing it requires a new build. |
| [Browser-side models](lib/research.ts) | The active case drives the chart, simplified statements and DCF. A saved page retains its input snapshot so another filing cannot silently rewrite an old thesis. | Client-side calculations are illustrative. The optional equity bridge uses your cash, debt and diluted share inputs. Other claims are excluded. |
| [Pyodide in a disposable worker](lib/python.ts) | Users can inspect a model in Python without running arbitrary code on the web server. The worker has bounded output and a stop control. | The first run downloads a runtime. Computation uses the visitor’s CPU and memory. |
| [Next.js and PostgreSQL](app/api/workspace/route.ts) | The web layer owns sessions, dashboards and notebooks. A versioned JSON document preserves block order. A conditional update detects concurrent edits and returns a conflict to a stale tab. | Whole-book writes favor small private notebooks. There is no simultaneous collaborative editor. |
| [One Spring Boot service](backend/src/main/java/dev/findash) | The API, dispatcher and consumer share a deployment. Dependency injection keeps valuation, gain and allocation strategies independently testable. Decimal arithmetic preserves portfolio precision. | The worker and API scale together. The interactive notebook remains usable while analytics is offline. |
| [Redis and shared in-flight reads](backend/src/main/java/dev/findash/Filings.java) | Concurrent misses for one ticker share a source read within each JVM. Redis holds fresh results for five minutes and fallback data for 24 hours. | A stale response is marked. The packaged filing remains available if the service fails. |

### What happens if a job fails?

[Jobs.java](backend/src/main/java/dev/findash/Jobs.java) commits the run and its outbox record in one database transaction. A repeated idempotency key with the same payload returns the original run ID. A different payload with that key returns HTTP 409.

The [dispatcher](backend/src/main/java/dev/findash/QueueWorker.java) retries publishing with backoff. A crash after publishing can produce a duplicate message, so the consumer checks the durable run state before completing it. The queue carries a run ID. Portfolio inputs stay in the analytics database. A successful run triggers an owner-scoped WebSocket event. Repeated failures go to a dead-letter queue for investigation. [Follow the failure and replay exercise](bench/README.md#failure-and-replay).

## Evidence and limits

- **10,443 searchable symbols and 2,644 model-ready symbols** in the committed snapshot. The filing window ends September 2026. Share classes can map to the same issuer. Tracking remains available when three comparable years of sales are missing. [Source rules, caveats and refresh procedure](docs/catalog.md)
- **One source read per cold burst** in three repeated 50-user tests after coalescing concurrent misses. Before the change the same test produced 17, 32 and 39 reads. The experiment used a simulated 40 ms source delay.
- **464 requests and zero HTTP errors** in a separate five-second local k6 check against the expanded filing API with ten virtual users. P95 was 146 ms during a concurrent web build. These local results do not establish public capacity. [k6 methodology, query plans and authenticated workloads](bench/README.md)

FinDash is a research and learning tool. Historical sales, hypothetical scenarios, optional provider quotes and invented demo data have different meanings. Check the original filing and the timestamp before using a number.

## Run locally

Install Node.js 22.13+ and npm. From the repository root run

```sh
npm ci
npm run local
```

Open [localhost:3000](http://localhost:3000). The local launcher uses PGlite for account data and creates a server key in the ignored `data/` directory. Keep the key and database together. The public web deployment uses Vercel and Neon. Account passwords are salted and hashed with scrypt. Session tokens live in HttpOnly cookies and the database holds their hashes. [Storage, recovery and release checklist](docs/launch.md)

| Goal | Command | Requirements |
| --- | --- | --- |
| Start the app with analytics | `npm run stack` | Docker Compose v2, port 3000 free |
| Exercise the local queue | `npm run lab:queue` | Docker Compose v2, port 18080 free |
| Refresh filing inputs | `npm run catalog:setup` then `npm run catalog:refresh` | Internet for public Parquet downloads |
| Examine PostgreSQL plans | `npm run plans` | Installed npm dependencies |
| Test the Java service | `mvn -B -ntp -f backend/pom.xml verify` | JDK 21 and Maven |

The full local stack includes [Grafana](http://localhost:3100), [Prometheus alerts](http://localhost:9090/alerts) and [Zipkin](http://localhost:9411). The Vercel deployment serves the web workspace and account APIs. The optional analytics service, Redis, queue and monitoring stack run separately. [AWS lab instructions](docs/aws.md) cover a disposable SQS integration. The [ECS, RDS, S3 and CloudWatch template](infra/aws.yaml) is a reference design and can incur charges.

### Explore the model in Python

Add a Python cell. `sales` is in USD millions. `growth` and `margin` are percentage points from the active case.

```python
for rate in (growth - 2, growth, growth + 2):
    year_five = sales * (1 + rate / 100) ** 5
    print(f"{rate:.1f}% growth → year 5 operating income ${year_five * margin / 100:,.0f}M")
```

### Verify a change

```sh
npm run lint
npm run typecheck
npm test
node scripts/infra-check.cjs
npm run build
npm run test:e2e
npx playwright install chromium
npm run test:browser
```

[CI](.github/workflows/ci.yml) checks the web and Java projects without cloud credentials. The API and browser suites use disposable local databases. They cover account isolation, revision conflicts, model persistence, pointer and keyboard reordering, mobile onboarding, Python execution and cancellation. Use `npm run walkthrough` to regenerate the demo recording.

[Configuration and recovery](docs/operations.md) · [Privacy](https://fin-dash-design-ad43.vercel.app/privacy) · [Report an issue](https://github.com/JayadityaVetsa/FinDashDesign/issues)
