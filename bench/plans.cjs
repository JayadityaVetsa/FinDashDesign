const { PGlite } = require("@electric-sql/pglite");
const { writeFileSync } = require("node:fs");
async function run() {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE analysis_run(id integer,owner_id text,created_at timestamptz);
 INSERT INTO analysis_run SELECT i, 'user-'||(i%1000), timestamp '2024-01-01'+i*interval '1 second' FROM generate_series(1,100000) i;
 ANALYZE analysis_run;`);
    const plan = async () =>
      (
        await db.query(
          "EXPLAIN (ANALYZE,BUFFERS) SELECT id FROM analysis_run WHERE owner_id='user-42' ORDER BY created_at DESC LIMIT 10",
        )
      ).rows
        .map((r) => r["QUERY PLAN"])
        .join("\n");
    const before = await plan();
    await db.exec(
      "CREATE INDEX analysis_owner_time ON analysis_run(owner_id,created_at DESC)",
    );
    const after = await plan();
    writeFileSync(
      "bench/plans.txt",
      "PGlite · 100,000 synthetic runs / 1,000 owners. Times are local only.\n\nBefore\n" +
        before +
        "\n\nAfter\n" +
        after +
        "\n",
    );
  } finally {
    await db.close();
  }
}
run();
