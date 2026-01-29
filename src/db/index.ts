import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

import * as schema from './schema';

declare global {
  // eslint-disable-next-line no-var
  var __cyberOpsHubPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __cyberOpsHubDb: ReturnType<typeof drizzle> | undefined;
}

export function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is missing');
  }

  const existing = globalThis.__cyberOpsHubPool;
  if (existing) return existing;

  const pool = new Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });

  if (process.env.NODE_ENV !== 'production') {
    globalThis.__cyberOpsHubPool = pool;
  }

  return pool;
}

export function getDb() {
  const existing = globalThis.__cyberOpsHubDb;
  if (existing) return existing;

  const pool = getPool();
  const db = drizzle(pool, { schema });
  if (process.env.NODE_ENV !== 'production') {
    globalThis.__cyberOpsHubDb = db;
  }
  return db;
}

