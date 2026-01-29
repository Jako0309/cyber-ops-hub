import { NextResponse } from 'next/server';
import { Client as PgClient } from 'pg';
import { createClient as createRedis } from 'redis';

export const runtime = 'nodejs';

export async function GET() {
  const startedAt = Date.now();

  const result: any = {
    ok: true,
    app: { ok: true },
    postgres: { ok: false, error: null as any },
    redis: { ok: false, error: null as any },
    ms: 0,
  };

  // PostgreSQL
  try {
    const pg = new PgClient({ connectionString: process.env.DATABASE_URL });
    await pg.connect();
    await pg.query('select 1 as ok');
    await pg.end();
    result.postgres.ok = true;
  } catch (e: any) {
    result.ok = false;
    result.postgres.error = e?.message ?? String(e);
  }

  // Redis
  try {
    const redis = createRedis({ url: process.env.REDIS_URL });
    redis.on('error', () => {});
    await redis.connect();
    const pong = await redis.ping();
    await redis.quit();
    result.redis.ok = pong === 'PONG';
    if (!result.redis.ok) {
      result.ok = false;
      result.redis.error = 'PING not PONG';
    }
  } catch (e: any) {
    result.ok = false;
    result.redis.error = e?.message ?? String(e);
  }

  result.ms = Date.now() - startedAt;

  const status = result.ok ? 200 : 503;
  return NextResponse.json(result, { status });
}