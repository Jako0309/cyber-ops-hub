import { NextRequest, NextResponse } from 'next/server';
import { getRelatedLogs } from '../../../../src/lib/mockStore';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sourceIp = searchParams.get('sourceIp') ?? undefined;
    const asset = searchParams.get('asset') ?? undefined;
    const start = searchParams.get('start') ?? undefined;
    const end = searchParams.get('end') ?? undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 30;
    const list = getRelatedLogs({ sourceIp, asset, start, end, limit });
    return NextResponse.json({ list });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to get related logs' }, { status: 500 });
  }
}
