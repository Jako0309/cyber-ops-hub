import { NextResponse } from 'next/server';
import { simulateOne } from '../../../../src/lib/mockStore';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  try {
    const { log, alert } = simulateOne();
    return NextResponse.json({ log, alert });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Simulate failed' }, { status: 500 });
  }
}
