# FinDash performance and reliability study

## What changes when 50 people open the same report?

The [first 27 k6 trials](results.json) revealed a cache stampede. In three independent cold waves of 50 requests, **17, 32 and 39** requests read the source. A [per-ticker future](../backend/src/main/java/dev/findash/Filings.java) now lets overlapping requests share a read. A second cache lookup closes the gap between the initial miss and acquiring ownership. The [six follow-up trials](retest.jsonl) recorded **1, 1 and 1** source reads for the same cold waves. This coordination is per JVM.

### Initial measurements

Each cell reports the median of three trials. P95 is in milliseconds. RPS is requests per second. Each cold trial is one wave, so the single-user cold number represents a single request per trial.

| Virtual users | Cache disabled P95 | Cold P95 | Warm P95 | Disabled RPS | Warm RPS |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 78.46 | 75.59 | 19.13 | 8.90 | 15.91 |
| 10 | 68.41 | 82.40 | 13.83 | 90.29 | 166.65 |
| 50 | 78.21 | 116.14 | 27.92 | 430.49 | 726.82 |

All 34,109 requests in the initial study completed without HTTP errors. At 50 users the median warm P95 was 64.3% lower than the disabled baseline in that experiment. Cold performance was worse. The change in source reads motivated request sharing.

### After request sharing

| 50-user trial | Cold P95 (ms) | Cold source reads | Warm P95 (ms) | Warm requests | HTTP errors |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 231.60 | 1 | 160.67 | 3,902 | 0 |
| 2 | 81.39 | 1 | 95.86 | 3,817 | 0 |
| 3 | 67.07 | 1 | 29.71 | 5,929 | 0 |

The retest reliably reduced duplicate work. Latency varied substantially while builds and tests shared the machine. A controlled follow-up should use a dedicated load generator, longer steady states, randomized order, multiple symbols and fresh paired baselines. These observations do not establish a production speedup.

## Reproduce the workload

The runs used a Windows laptop with an Intel Core i7-1360P, JDK 21, Spring Boot 3.5.14, Redis 7.4.2, PostgreSQL 16.6, ElasticMQ 1.6.15 and k6 1.3.0. Services ran natively on loopback. Changes were in a working tree based on `9dcdbe7`. The raw files preserve both development stages. The current code includes request sharing.

The [k6 script](filings.js) calls Spring directly at `GET /v1/filings/AAPL`. The archived run checked FY2024 sales of 391035 million USD. New runs check the Apple sales value in the generated catalog. A **simulated 40 ms source delay** represents an upstream read. Default application delay is zero. This workload excludes browser rendering, Next.js, third-party traffic and portfolio jobs.

1. Use an isolated local Compose project with a random `ANALYSIS_SECRET` in the shell. Set `SOURCE_DELAY=40` and `CACHE_ENABLED=false`, then run `docker compose up -d --build analytics`. Wait for a successful filing request before measuring. Run the disabled command below.
2. Set `CACHE_ENABLED=true` and run `docker compose up -d analytics`. Warm up the JVM with the same endpoint. Clear only the benchmark key before each cold wave, then immediately run the warm trial.
3. Repeat with `USERS` of 1, 10 and 50 and `TRIAL` of 1, 2 and 3. Give each output a unique path. The mode label selects the workload. Only the server setting disables Redis. Override `BASE` for a different loopback port.
4. Stop the isolated project with `docker compose stop`. Keep the raw JSON files. The error field is an HTTP failure rate from 0 to 1. The script fails if a sales check fails or any HTTP request fails.

```sh
k6 run --no-usage-report -e MODE=disabled -e USERS=50 -e TRIAL=1 -e OUT=disabled-50-1.json bench/filings.js
# Enable the server cache before the following commands.
docker compose exec -T redis redis-cli DEL findash:annual:v2:AAPL
k6 run --no-usage-report -e MODE=cold -e USERS=50 -e TRIAL=1 -e OUT=cold-50-1.json bench/filings.js
k6 run --no-usage-report -e MODE=warm -e USERS=50 -e TRIAL=1 -e OUT=warm-50-1.json bench/filings.js
```

Steady modes use constant virtual users for eight seconds, with a 50 ms pause after each request. Cold mode sends one request per virtual user. A cache hit, a joined request and an actual source read have separate response headers. The initial study predates the joined-request counter.

## Database access

Run `npm run plans` to regenerate [EXPLAIN ANALYZE output](plans.txt) for 100,000 synthetic PGlite runs across 1,000 owners. The query requests one owner's ten most recent runs. A sequential scan discarded 99,900 rows and used 637 shared buffer hits. The composite index on `(owner_id, created_at DESC)` used ten hits and three reads. The sample execution times were 49.302 ms and 0.651 ms. This isolates one read pattern. Index storage, write overhead and concurrent pool contention need separate measurement. HikariCP is limited to eight connections per JVM.

## Queue checks

With the same private `ANALYSIS_SECRET` as the standalone Compose analytics container, run `node bench/jobs.mjs`. It uses a synthetic account and checks duplicate acceptance, conflicting requests, cross-owner isolation, asynchronous valuation and one upward price crossing. The web launcher generates its own ephemeral signing secret, so use a standalone stack for this test.

### Two-account WebSocket check

On the local Windows stack the first submission was accepted in 1,378 ms and its completion event arrived 3,176 ms after submission. The second took 38 ms to accept and 606 ms to deliver its event. The other account received zero events. These two observations include service startup effects, processing and socket delivery. They are a smoke test, with no claim about queue capacity or latency percentiles.

### Failure and replay

A [dedicated integration test](../backend/src/test/java/dev/findash/RecoveryIT.java) simulates a queued record from an incompatible schema. It inserts only its own synthetic run in a disposable database and lets the real dispatcher and SQS client handle delivery. The test uses fixed loopback ports. Use a fresh, isolated database and queue for this test.

1. Start the separate fixture with `docker compose -f bench/recovery.compose.yaml up -d --wait`. It has no persistent database volume. Give ElasticMQ time to initialize.
2. Set the environment variable `FINDASH_RECOVERY_TEST=true`. Run `mvn -f backend/pom.xml -Dtest=RecoveryIT test`. Without the variable this isolated test is skipped. The normal queue visibility timeout is 15 seconds.
3. Look up the printed trace ID in [the isolated Zipkin instance](http://127.0.0.1:19411). After inspecting the result, stop the disposable services with `docker compose -f bench/recovery.compose.yaml down`.

**Recorded outcome.** The native test used PostgreSQL 16.6, ElasticMQ with a two-second visibility timeout and a local Zipkin-compatible recorder. The [captured spans](recovery-trace.jsonl) share trace ID `6b2aacf04c1565ffe317aec5b1d089b5`. The four errors came from an intentionally incomplete stored input. After the fourth delivery the failed-run gauge rose above zero and the message arrived in the failed queue. The test corrected only that run, submitted the same ID twice, waited for a committed result and acknowledged the failed message. One delivery recorded the result and crossing. The duplicate saw the committed row and returned without calculating it again. The failed-run gauge returned to zero. This verified the metric used by [the alert rule](../infra/alerts.yml). Rendering Grafana and external notification delivery were outside this native test.

When investigating a real failed run, identify the cause before replay. Check the original ID and result state, repair the compatibility issue, then send the original ID and verify its committed result before removing the failed message. Never log user input or provider keys to diagnose a retry.

## Authenticated workspace

Run `npm run build` and then `npm run bench:workspace` with k6 on the PATH or the executable path in `K6_BIN`. The [launcher](workspace.cjs) binds a Next.js production build and an ephemeral PGlite gateway to loopback on fresh ports. It measures the Next.js account and research routes independently of the Spring service. No third-party credentials or traffic are involved.

| Virtual users | Sign-in P95 | Read P95 | Save P95 | HTTP requests including setup | Checks passed |
| ---: | ---: | ---: | ---: | ---: | ---: |
| [10](workspace/10.json) | 830 ms | 180 ms | 193 ms | 130 | 120/120 |
| [50](workspace/50.json) | 3,200 ms | 906 ms | 916 ms | 650 | 600/600 |

The [scenario](workspace.js) creates a distinct account per user sequentially, then starts one concurrent journey per user. Each signs in, reads a default page and runs five save/read cycles with 250 ms pauses. Checks assert the expected owner email, note contents and revision on each read. Both trials had zero HTTP failures. Each load ran once on Windows with Node 22.14, Next.js 16.5.3 and k6 1.3.0. The three timing trends exclude signup. The run used the initial redesign build before the auth-attempt expiry index was added.

These are local measurements, with a single small page per user. The 50-user run includes only 50 timed sign-ins. It cannot establish a sustainable user count or predict hosted latency. Each larger notebook increases the request and response size because the API currently exchanges the full book. Repeat against an isolated staging environment with real network latency, realistic book sizes and sustained traffic before setting a capacity target.

## Expanded catalog smoke test

On December 22, 2026 the Java 21 service loaded the generated ticker catalog. Requests to ANET, ORCL and BRK-B returned FY2025, FY2026 and FY2025 snapshots respectively. The [synthetic job test](jobs.mjs) completed two runs through local PostgreSQL, Redis and ElasticMQ. The WebSocket events arrived after 2,684 ms and 604 ms. Only the second crossed the sample alert threshold. Retries returned the original run ID and a different user could neither read the run nor receive the notification.

A separate five-second k6 smoke test against the AAPL endpoint used 10 virtual users, the default zero source delay and no prefilled Apple entry. The service completed **464 requests with 0 HTTP errors**, 456 cache hits, 7 coalesced requests and 1 source read. Throughput was 92.14 requests/s and p95 was 146.14 ms. The web production build was running concurrently. This checks the updated data path and is unsuitable for estimating a public user limit or comparing with the controlled delay experiments above.

```sh
k6 run -e USERS=10 -e DURATION=5s -e MODE=warm -e TRIAL=1 -e BASE=http://127.0.0.1:18080 bench/filings.js
```

Use port 8080 instead when running the regular local stack.
