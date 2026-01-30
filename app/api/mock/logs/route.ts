import { NextRequest, NextResponse } from 'next/server';
import { getLogs, addLog } from '../../../../src/lib/mockStore';
import type { LogEntry } from '../../../../src/lib/siemTypes';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') ?? undefined;
    const level = searchParams.get('level') ?? undefined;
    const source = searchParams.get('source') ?? undefined;
    const start = searchParams.get('start') ?? undefined;
    const end = searchParams.get('end') ?? undefined;
    const sort = (searchParams.get('sort') as 'time' | 'level' | 'source') ?? 'time';
    const order = (searchParams.get('order') as 'asc' | 'desc') ?? 'desc';
    const page = searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;
    const timeRange = start || end ? { start: start ?? '', end: end ?? '' } : undefined;
    const { list, total } = getLogs({
      search,
      level,
      source,
      timeRange,
      sort,
      order,
      page,
      limit,
    });
    return NextResponse.json({ list, total });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to list logs' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id = `LOG-${String(Date.now()).slice(-8)}`;
    const entry: LogEntry = {
      id,
      timestamp: body.timestamp ?? new Date().toISOString(),
      level: body.level ?? 'info',
      source: body.source ?? 'SIEM',
      message: body.message ?? `Simulated log ${id}`,
      raw: body.raw ?? `[${new Date().toISOString()}] ${(body.level ?? 'INFO').toUpperCase()}: ${body.message ?? id}`,
      fields: body.fields ?? { src_ip: body.sourceIp ?? '192.168.1.1', action: 'SIMULATED' },
    };
    addLog(entry);
    return NextResponse.json(entry);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to add log' }, { status: 500 });
  }
}
