# Deployment and capacity review

**Recommendation** — A guest research preview is the smallest useful public release. Start with the bundled filings, scenario editor, local notes and in-browser Python. Treat a hosted account beta as a separate rollout. The current measurements cover local software. No hosted configuration, quotas, backup recovery or public availability were verified.

## Where data lives

| Data | System | Details |
| --- | --- | --- |
| Guest notebook | Browser local storage | `findash-research-guest-v1` contains reports, notes, code, output, assumptions, checklists, tracked symbols, manual prices and covers. Browser storage can be cleared. Anyone sharing the browser profile may see it. |
| Email and login | Next.js API and PostgreSQL | `findash_users` stores a normalized email, salt and scrypt hash. `findash_sessions` stores a token hash and expiry. The browser holds the random token in an HttpOnly, SameSite=Lax cookie for up to 30 days. HTTPS enables the Secure flag. |
| Profile and dashboards | Same database | `findash_profiles` stores holdings, preferences, onboarding state and optional server-encrypted provider credentials. `findash_dashboards` stores widget layouts by owner. |
| Saved research | Same database | `findash_research` stores a JSON book and per-user revision. Updates compare the revision before writing. Unsynced recovery data can also remain in local storage. |
| Analysis jobs | Spring Boot and its separate PostgreSQL database | Submitted portfolio inputs, results, outbox records and alert state remain in the analytics database. The queue carries run IDs. Redis caches filing responses. Both services read the [generated filing catalog](catalog.md). The separate [AWS lab](aws.md) uses synthetic data. |
| Python | Browser | Execution happens in a sandboxed frame and worker. The notebook can save submitted code and output. Avoid private keys in cells. |

`npm run local` and `npm run stack` use the embedded database in `data/local-pg` for the web app. The separate server key is `data/local-encryption.key`. These files are ignored by Git. A hosted Next.js instance uses a configured Neon connection through `DATABASE_URL` or `POSTGRES_URL`. A deployment does not transfer local accounts. The current auth route does not use Supabase.

## Before accepting public signups

1. Confirm the host and database have enforceable zero-spend settings, including bandwidth, storage and database compute. If this cannot be verified, keep the app local. Use separate test and production databases and never ship the local gateway or local keys.
2. Test the deployed origin, HTTPS cookies, session revocation and account isolation. Configure the optional provider key secret securely or keep market connections disabled. Review data licensing before distributing live quotes.
3. Add email verification and a self-service recovery process with expiring single-use tokens. The current operator-only CLI requires separate identity verification. Review [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) and [recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). Test restore from backup, define retention and account deletion, and review browser storage on shared devices.
4. Review abuse protections. The [auth route](../app/api/auth/route.ts) shares a fixed-window cap of 200 total attempts per 15 minutes across registrations and sign-ins. There is also a per-email limit of ten attempts per 15 minutes. One busy period can block legitimate requests. Add host-level throttling and load-test fair limits before increasing traffic.
5. Test a sustained mix of reads, larger book saves, signup bursts, failed logins and reconnects in staging. Track errors, tail latency, quota consumption and database contention. The [local k6 results](../bench/README.md#authenticated-workspace) provide a baseline only.
6. Keep optional analytics private until service authentication, WebSocket origin checks, queue durability, backups and multi-instance event delivery have been tested on the target network. The Compose services and AWS template are development and reference assets.

Setting `ALLOW_REGISTRATION=false` closes new registrations on an existing configured server. It does not disable existing sign-ins. For a public guest-only release set `NEXT_PUBLIC_GUEST_ONLY=true` before building and keep it set at runtime. Rebuild to change modes. Leave database, market and analytics credentials unset on that release. The research toolbar shows device-only storage, login redirects to research, and the server declines account access.
