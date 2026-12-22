# Running FinDash

## Local development

Run `npm ci` and then `npm run local` from the repository root. Use [localhost:3000](http://localhost:3000) for the configured origin. The launcher binds the app and its Neon-compatible SQL gateway to loopback. Each launch uses a random gateway password. PGlite persists the account database under `data/local-pg`. The provider encryption key is generated once at `data/local-encryption.key`. Keep the directory private. Stop the process before copying or restoring it.

`npm run stack` starts the same web app, plus Docker Compose services. The Java service stores jobs in a PostgreSQL volume separate from account data. The queue and cache are local and disposable. Stop with Ctrl+C. The launcher requests a Compose stop on shutdown. If a terminal closes abruptly, check for remaining containers. Do not expose any development ports to a public network.

| Port | Purpose |
| --- | --- |
| 3000 | Web app |
| 8080 | Analytics HTTP API, WebSocket and Actuator |
| 3100 | Grafana with the FinDash dashboard |
| 9090 | Prometheus metrics and local alert evaluation |
| 9411 | Zipkin spans |

For a standalone run with an existing Neon database, copy [.env.example](../.env.example) to `.env.local`, set a development connection and use `npm run dev`. The web app creates prefixed tables and functions on first use. `npm run db:migrate` runs initialization explicitly. Keep production data separate from development and previews.

## Configuration

| Server variable | Use |
| --- | --- |
| `DATABASE_URL` or `POSTGRES_URL` | Neon HTTP driver connection for accounts, research and dashboards |
| `APP_ORIGIN` | Exact application origin for request checks and WebSocket handshake |
| `ALLOW_REGISTRATION` | Defaults to true. Set to false to close new registrations |
| `FINDASH_KEY_SECRET` | Stable, random 32-byte key in hex for optional Finnhub credentials |
| `ANALYSIS_URL` | Next.js to Spring HTTP address |
| `ANALYSIS_SECRET` | Shared server-only signing secret, at least 32 characters |
| `EVENTS_URL` | Browser-reachable WebSocket endpoint, with TLS on HTTPS sites |
| `SEC_CONTACT` | Contact email for optional Company Facts refreshes |

Never prefix secrets with `NEXT_PUBLIC_`. Local launchers supply the required settings automatically. For a separate environment use a secret manager. Back up both data and keys securely. Keep connections disabled if an environment cannot protect the keys. Legacy plaintext provider keys are encrypted when a profile is next read with a configured secret. Dormant records and old backups may still contain plaintext. Replacing the secret without migration requires users to reconnect. Check provider permissions and quotas before enabling a publicly hosted connection.

Guest edits stay in local storage. Onboarding can create a new account notebook. Opening account pages or explicitly copying a guest page starts account editing. Account changes save after 1.4 seconds of inactivity or with the Save button. Check for Saved before navigating away. Research saves use a revision check. On a conflict, autosave pauses. Choose Save for conflict options and preserve a copy before reloading. A local recovery draft may remain on the device after an interrupted save. Use separate browser profiles on shared computers. Dashboard changes from other devices appear on reload.

## Account recovery

Email addresses serve as account identifiers. There is no email verification or reset provider. After verifying ownership independently, an operator with a configured development or hosted database can set `FINDASH_NEW_PASSWORD` privately and run `npm run reset-password -- you@example.com`. Clear the variable afterward. This revokes sessions. The command reads `.env.local` and is independent of the temporary local SQL gateway. Previous Supabase accounts have no automatic migration.

## Operational boundaries

- Browser code runs locally with a 30-second execution timeout and 12,000-character output cap. The runtime does not provide a hard memory quota.
- Job IDs are delivered only to authenticated event sessions. The client polls for the submitted ID when a notification is missed. Threshold checks require a manual price dated today in UTC. Keep the same target across runs to test a crossing.
- The application has no background quote subscription. Provider data is optional. A watched research page is a shortcut to the saved snapshot.
- The local SQS emulator exercises delivery and replay. It cannot validate AWS IAM, network policies, service limits or regional behavior. The in-process socket registry assumes one instance. Multi-instance delivery would require a shared notification channel.
- The [cloud template](../infra/aws.yaml) is for offline review. The structural check does not establish deployment readiness. Do not provision it on a zero-cost budget. No paid infrastructure or credits are needed for local development.
