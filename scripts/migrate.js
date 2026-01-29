const { Pool } = require('pg');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function connectWithRetry(pool, { attempts, delayMs }) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (e) {
      lastErr = e;
      console.log(`[migrate] waiting for postgres... (${i}/${attempts})`);
      await sleep(delayMs);
    }
  }
  throw lastErr || new Error('postgres not ready');
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('[migrate] DATABASE_URL is missing');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });

  try {
    await connectWithRetry(pool, { attempts: 60, delayMs: 2000 });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS __migrations (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(
      `INSERT INTO __migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING;`,
      ['init'],
    );

    console.log('[migrate] ok');
  } finally {
    await pool.end().catch(() => {});
  }
}

main().catch((e) => {
  const msg = e instanceof Error ? e.stack || e.message : String(e);
  console.error(`[migrate] failed: ${msg}`);
  process.exit(1);
});

