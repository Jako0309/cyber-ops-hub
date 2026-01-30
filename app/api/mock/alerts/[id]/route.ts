import { NextRequest, NextResponse } from 'next/server';
import { getAlert, updateAlert } from '../../../../../src/lib/mockStore';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const alert = getAlert(id);
    if (!alert) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(alert);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to get alert' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const actor = (req.headers.get('X-Actor-Id') as string) || 'SOC ANALYST';
    const patch: { status?: string; assignedTo?: string; assigneeTeam?: string } = {};
    if (body.status != null) patch.status = body.status;
    if (body.assignedTo != null) patch.assignedTo = body.assignedTo;
    if (body.assigneeTeam != null) patch.assigneeTeam = body.assigneeTeam;
    const updated = updateAlert(id, patch, actor);
    if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to update alert' }, { status: 500 });
  }
}
