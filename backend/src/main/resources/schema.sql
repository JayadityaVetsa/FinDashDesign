CREATE TABLE IF NOT EXISTS analysis_run (
 id uuid PRIMARY KEY, owner_id text NOT NULL, request_key text NOT NULL,
 input jsonb NOT NULL, result jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz, failed boolean NOT NULL DEFAULT false,
 UNIQUE(owner_id, request_key)
);
ALTER TABLE analysis_run ADD COLUMN IF NOT EXISTS trace_parent text;
CREATE INDEX IF NOT EXISTS analysis_owner_time ON analysis_run(owner_id,created_at DESC);
CREATE TABLE IF NOT EXISTS analysis_outbox (
 run_id uuid PRIMARY KEY REFERENCES analysis_run(id),
 available_at timestamptz NOT NULL DEFAULT now(),
 attempts int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS outbox_due ON analysis_outbox(available_at);
CREATE TABLE IF NOT EXISTS price_state (
 owner_id text NOT NULL, ticker text NOT NULL, price numeric NOT NULL,
 revision bigint NOT NULL, PRIMARY KEY(owner_id,ticker)
);
CREATE TABLE IF NOT EXISTS price_alert (
 run_id uuid NOT NULL REFERENCES analysis_run(id), ticker text NOT NULL, PRIMARY KEY(run_id,ticker)
);
