const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const { drizzle } = require('drizzle-orm/node-postgres');
const { migrate } = require('drizzle-orm/node-postgres/migrator');

function loadEnvFile(filename, { skipKeys = [] } = {}) {
  const full = path.join(process.cwd(), filename);
  if (!fs.existsSync(full)) return;
  const content = fs.readFileSync(full, 'utf8');
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    if (!key) continue;
    if (skipKeys.includes(key)) continue;
    if (process.env[key] !== undefined) continue;
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

if (!process.env.DATABASE_URL) {
  loadEnvFile('.env.local', { skipKeys: ['NODE_ENV'] });
  if (!process.env.DATABASE_URL) loadEnvFile('.env', { skipKeys: ['NODE_ENV'] });
}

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
    console.log('[migrate] skip (no DATABASE_URL, SIEM mock-only)');
    process.exit(0);
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });

  try {
    await connectWithRetry(pool, { attempts: 60, delayMs: 2000 });
    const db = drizzle(pool);

    const migrationsFolder = path.join(__dirname, '..', 'drizzle');
    await migrate(db, { migrationsFolder });

    console.log('[migrate] ok (drizzle)');
  } finally {
    await pool.end().catch(() => {});
  }
}

main().catch((e) => {
  const msg = e instanceof Error ? e.stack || e.message : String(e);
  console.error(`[migrate] failed: ${msg}`);
  process.exit(1);
});

