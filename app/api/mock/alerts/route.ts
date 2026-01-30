import { NextRequest, NextResponse } from 'next/server';
import { getAlerts, addAlert } from '../../../../src/lib/mockStore';
import type { Alert } from '../../../../src/lib/siemTypes';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const priority = searchParams.get('priority') ?? undefined;
    const status = searchParams.get('status') ?? undefined;
    const eventType = searchParams.get('eventType') ?? undefined;
    const asset = searchParams.get('asset') ?? undefined;
    const search = searchParams.get('search') ?? undefined;
    const page = searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;
    const { list, total } = getAlerts({
      priority: priority || undefined,
      status: status || undefined,
      eventType: eventType || undefined,
      asset: asset || undefined,
      search: search || undefined,
      page,
      limit,
    });
    return NextResponse.json({ list, total });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to list alerts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const actor = (req.headers.get('X-Actor-Id') as string) || 'SOC ANALYST';
    const id = `ALT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(Date.now()).slice(-4)}`;
    const timeline = [
      {
        id: `tl-new-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor,
        action: 'ALERT_CREATED',
        details: body.logId ? `Created from log ${body.logId}` : 'Created from log',
      },
    ];
    const alert: Alert = {
      id,
      title: body.title ?? `Alert from log ${body.logId ?? ''}`,
      description: body.description ?? body.message ?? '',
      priority: body.priority ?? 'medium',
      status: 'new',
      eventType: body.eventType ?? 'suspicious',
      source: body.source ?? 'SIEM',
      severity: body.severity ?? 5,
      confidence: body.confidence ?? 70,
      firstSeen: body.timestamp ?? new Date().toISOString(),
      lastSeen: body.timestamp ?? new Date().toISOString(),
      sourceIp: body.sourceIp ?? body.fields?.src_ip ?? '0.0.0.0',
      destIp: body.destIp ?? body.fields?.dest_ip ?? '0.0.0.0',
      sourceUser: body.sourceUser ?? body.fields?.user_id ?? '',
      destUser: body.destUser ?? '',
      affectedAssets: body.affectedAssets ?? [],
      iocs: body.iocs ?? [],
      relatedAlerts: [],
      tags: body.tags ?? [],
      detectionRule: body.detectionRule ?? 'Manual-from-Log',
      timeline,
      comments: [],
    };
    const created = addAlert(alert);
    return NextResponse.json(created);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Failed to create alert' }, { status: 500 });
  }
}
