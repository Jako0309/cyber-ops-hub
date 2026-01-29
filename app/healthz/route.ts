import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { createClient } from 'redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Subcheck =
  | { ok: true; latency_ms: number }
  | { ok: false; latency_ms: number; error: string };

const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
});

async function checkPostgres(): Promise<Subcheck> {
  const started = Date.now();
  try {
    await pgPool.query('SELECT 1 AS ok');
    return { ok: true, latency_ms: Date.now() - started };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, latency_ms: Date.now() - started, error: msg };
  }
}

async function checkRedis(): Promise<Subcheck> {
  const started = Date.now();
  const url = process.env.REDIS_URL;
  if (!url) {
    return { ok: false, latency_ms: 0, error: 'REDIS_URL is missing' };
  }

  const client = createClient({ url });
  try {
    await client.connect();
    await client.ping();
    await client.quit();
    return { ok: true, latency_ms: Date.now() - started };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    try {
      client.disconnect();
    } catch {
      // ignore
    }
    return { ok: false, latency_ms: Date.now() - started, error: msg };
  }
}

export async function GET() {
  const postgres = await checkPostgres();
  const redis = await checkRedis();

  const ok = postgres.ok && redis.ok;
  const status = ok ? 200 : 503;

  return NextResponse.json(
    {
      ok,
      postgres,
      redis,
      time: new Date().toISOString(),
    },
    { status },
  );
}

