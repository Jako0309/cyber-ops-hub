import { NextResponse } from 'next/server';
import { getStats } from '../../../../src/lib/mockStore';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const stats = getStats();
    return NextResponse.json(stats);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to get stats' }, { status: 500 });
  }
}
