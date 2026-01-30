/**
 * 统一内存 Store：alerts + logs，供 /api/mock/* 使用。
 * 开发单进程下持久；serverless 冷启动会重置，可后续换 DB。
 */
import type { Alert, LogEntry, DashboardStats, TrendDataPoint, AssetRisk, ThreatActor } from './siemTypes';
import type { TimelineEvent } from './siemTypes';
import { siemAlerts, siemLogEntries, siemAssetRisks, siemThreatActors } from './siemMockData';

const g = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : ({} as any));
const KEY = '__siem_mock_store';

function deepClone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

export interface StoreState {
  alerts: Alert[];
  logs: LogEntry[];
  assetRisks: AssetRisk[];
  threatActors: ThreatActor[];
}

function initStore(): StoreState {
  const alerts = deepClone(siemAlerts) as Alert[];
  const logs = deepClone(siemLogEntries) as LogEntry[];
  const assetRisks = deepClone(siemAssetRisks);
  const threatActors = deepClone(siemThreatActors);
  return { alerts, logs, assetRisks, threatActors };
}

function getStore(): StoreState {
  if (!(g as any)[KEY]) (g as any)[KEY] = initStore();
  return (g as any)[KEY];
}

// ---------- Alerts ----------
export function getAlerts(filters?: {
  priority?: string;
  status?: string;
  eventType?: string;
  asset?: string;
  search?: string;
  page?: number;
  limit?: number;
}): { list: Alert[]; total: number } {
  const { alerts } = getStore();
  let list = [...alerts];
  if (filters?.priority && filters.priority !== 'all') {
    list = list.filter((a) => a.priority === filters.priority);
  }
  if (filters?.status && filters.status !== 'all') {
    list = list.filter((a) => a.status === filters.status);
  }
  if (filters?.eventType && filters.eventType !== 'all') {
    list = list.filter((a) => a.eventType === filters.eventType);
  }
  if (filters?.asset) {
    const asset = filters.asset;
    list = list.filter((a) => a.affectedAssets?.some((x) => x === asset || x.includes(asset)));
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
    );
  }
  const total = list.length;
  const page = filters?.page ?? 1;
  const limit = Math.min(filters?.limit ?? 50, 100);
  list = list.slice((page - 1) * limit, page * limit);
  return { list, total };
}

export function getAlert(id: string): Alert | null {
  const { alerts } = getStore();
  return alerts.find((a) => a.id === id) ?? null;
}

const DEFAULT_ACTOR = 'SOC ANALYST';

export function updateAlert(
  id: string,
  patch: Partial<Pick<Alert, 'status' | 'assignedTo' | 'assigneeTeam'>>,
  actor: string = DEFAULT_ACTOR
): Alert | null {
  const store = getStore();
  const idx = store.alerts.findIndex((a) => a.id === id);
  if (idx < 0) return null;
  const alert = store.alerts[idx] as Alert;
  const prev = { ...alert };
  if (patch.status !== undefined) {
    (alert as Alert).status = patch.status;
    const ev: TimelineEvent = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      actor,
      action: 'STATUS_CHANGED',
      details: patch.status,
    };
    alert.timeline = [...(alert.timeline || []), ev];
    if (patch.status === 'resolved') {
      (alert as Alert).resolvedAt = new Date().toISOString();
    }
  }
  if (patch.assignedTo !== undefined) {
    (alert as Alert).assignedTo = patch.assignedTo;
    (alert as Alert).assigneeTeam = patch.assigneeTeam;
    const ev: TimelineEvent = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      actor,
      action: 'ASSIGNED',
      details: patch.assignedTo || 'Unassigned',
    };
    alert.timeline = [...(alert.timeline || []), ev];
  }
  return alert;
}

export function addAlert(alert: Omit<Alert, 'timeline' | 'comments'> & { timeline?: TimelineEvent[]; comments?: Alert['comments'] }): Alert {
  const store = getStore();
  const full: Alert = {
    ...alert,
    timeline: alert.timeline ?? [
      {
        id: `tl-new-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: 'System',
        action: 'ALERT_CREATED',
        details: 'Created from log',
      },
    ],
    comments: alert.comments ?? [],
  };
  store.alerts.unshift(full);
  return full;
}

// ---------- Logs ----------
export function getLogs(filters?: {
  search?: string;
  level?: string;
  source?: string;
  timeRange?: { start: string; end: string };
  sort?: 'time' | 'level' | 'source';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}): { list: LogEntry[]; total: number } {
  const { logs } = getStore();
  let list = [...logs];
  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (l) =>
        l.message.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q) ||
        l.raw.toLowerCase().includes(q) ||
        (l.fields && JSON.stringify(l.fields).toLowerCase().includes(q))
    );
  }
  if (filters?.level && filters.level !== 'all') {
    list = list.filter((l) => l.level === filters!.level);
  }
  if (filters?.source) {
    list = list.filter((l) => l.source === filters!.source);
  }
  if (filters?.timeRange?.start) {
    const t = new Date(filters.timeRange.start).getTime();
    list = list.filter((l) => new Date(l.timestamp).getTime() >= t);
  }
  if (filters?.timeRange?.end) {
    const t = new Date(filters.timeRange.end).getTime();
    list = list.filter((l) => new Date(l.timestamp).getTime() <= t);
  }
  const sort = filters?.sort ?? 'time';
  const order = filters?.order ?? 'desc';
  list.sort((a, b) => {
    let cmp = 0;
    if (sort === 'time') cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    else if (sort === 'level') cmp = (a.level || '').localeCompare(b.level || '');
    else if (sort === 'source') cmp = (a.source || '').localeCompare(b.source || '');
    return order === 'asc' ? cmp : -cmp;
  });
  const total = list.length;
  const page = filters?.page ?? 1;
  const limit = Math.min(filters?.limit ?? 50, 100);
  list = list.slice((page - 1) * limit, page * limit);
  return { list, total };
}

export function addLog(entry: LogEntry): LogEntry {
  const store = getStore();
  store.logs.unshift(entry);
  return entry;
}

export function getRelatedLogs(params: { sourceIp?: string; asset?: string; start?: string; end?: string; limit?: number }): LogEntry[] {
  const { logs } = getStore();
  let list = [...logs];
  if (params.sourceIp) {
    list = list.filter(
      (l) =>
        (l.fields?.src_ip && String(l.fields.src_ip).includes(params.sourceIp!)) ||
        (l.raw && l.raw.includes(params.sourceIp!))
    );
  }
  if (params.asset) {
    list = list.filter((l) => l.raw?.includes(params.asset!) || (l.fields && JSON.stringify(l.fields).includes(params.asset!)));
  }
  if (params.start) {
    const t = new Date(params.start).getTime();
    list = list.filter((l) => new Date(l.timestamp).getTime() >= t);
  }
  if (params.end) {
    const t = new Date(params.end).getTime();
    list = list.filter((l) => new Date(l.timestamp).getTime() <= t);
  }
  list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return list.slice(0, params.limit ?? 30);
}

// ---------- Stats（由 alerts 计算） ----------
export function getStats(): DashboardStats {
  const { alerts, assetRisks, threatActors } = getStore();
  const now = Date.now();
  const resolved = alerts.filter((a) => a.status === 'resolved');
  const resolutionMinutes = resolved
    .filter((a) => a.resolvedAt)
    .map((a) => (new Date(a.resolvedAt!).getTime() - new Date(a.firstSeen).getTime()) / (60 * 1000));
  const avgResolutionTime =
    resolutionMinutes.length > 0 ? Math.round(resolutionMinutes.reduce((s, m) => s + m, 0) / resolutionMinutes.length) : 45;

  const openStatuses = ['new', 'acknowledged', 'assigned', 'in_progress'];
  const openTickets = alerts.filter((a) => openStatuses.includes(a.status)).length;
  const inProgressTickets = alerts.filter((a) => a.status === 'in_progress' || a.status === 'assigned').length;
  const resolvedTickets = alerts.filter((a) => a.status === 'resolved').length;
  const slaBreached = 0; // mock

  const alertsTrend: TrendDataPoint[] = Array.from({ length: 24 }, (_, i) => {
    const t = new Date(now - (23 - i) * 60 * 60 * 1000);
    const next = new Date(t.getTime() + 60 * 60 * 1000);
    const count = alerts.filter((a) => {
      const ts = new Date(a.firstSeen).getTime();
      return ts >= t.getTime() && ts < next.getTime();
    }).length;
    return { timestamp: t.toISOString(), value: count };
  });

  const threatsTrend: TrendDataPoint[] = Array.from({ length: 7 }, (_, i) => ({
    timestamp: new Date(now - (6 - i) * 24 * 60 * 60 * 1000).toISOString(),
    value: Math.floor(Math.random() * 10) + 2,
  }));

  return {
    totalAlerts: alerts.length,
    criticalAlerts: alerts.filter((a) => a.priority === 'critical').length,
    highAlerts: alerts.filter((a) => a.priority === 'high').length,
    mediumAlerts: alerts.filter((a) => a.priority === 'medium').length,
    lowAlerts: alerts.filter((a) => a.priority === 'low').length,
    newAlerts: alerts.filter((a) => a.status === 'new').length,
    acknowledgedAlerts: alerts.filter((a) => a.status === 'acknowledged').length,
    assignedAlerts: alerts.filter((a) => a.status === 'assigned').length,
    inProgressAlerts: alerts.filter((a) => a.status === 'in_progress').length,
    resolvedAlerts: alerts.filter((a) => a.status === 'resolved').length,
    falsePositiveAlerts: alerts.filter((a) => a.status === 'false_positive').length,
    suppressedAlerts: alerts.filter((a) => a.status === 'suppressed').length,
    avgResolutionTime,
    openTickets,
    inProgressTickets,
    resolvedTickets,
    slaBreached,
    alertsTrend,
    threatsTrend,
    topAttackedAssets: assetRisks.slice(0, 5),
    topThreatActors: threatActors.slice(0, 5),
  };
}

export function resetStore(): void {
  (g as any)[KEY] = undefined;
  getStore();
}

// ---------- Simulate：随机一条 log + 一条 alert ----------
const LEVELS: LogEntry['level'][] = ['debug', 'info', 'warning', 'error', 'critical'];
const SOURCES = ['SIEM', 'EDR', 'WAF', 'NDR', 'Firewall', 'IDS'];
const MESSAGES = ['Connection established', 'Authentication attempt', 'File access', 'Process execution', 'Network traffic', 'Suspicious login', 'Policy check'];
const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
const EVENT_TYPES = ['malware', 'phishing', 'suspicious', 'brute_force', 'lateral_move'] as const;

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

export function simulateOne(): { log: LogEntry; alert: Alert } {
  const store = getStore();
  const now = new Date().toISOString();
  const idx = Math.floor(Math.random() * 1000);
  const level = pick(LEVELS, idx);
  const source = pick(SOURCES, idx);
  const message = pick(MESSAGES, idx);
  const log: LogEntry = {
    id: `LOG-${String(Date.now()).slice(-8)}`,
    timestamp: now,
    level,
    source,
    message: `Simulated - ${message}`,
    raw: `[${now}] ${level.toUpperCase()}: ${source}: ${message}`,
    fields: { src_ip: `192.168.${(idx % 254) + 1}.${(idx % 254) + 1}`, action: 'SIMULATED' },
  };
  store.logs.unshift(log);

  const altId = `ALT-${now.slice(0, 10).replace(/-/g, '')}-${String(Date.now()).slice(-4)}`;
  const priority = pick(PRIORITIES, idx);
  const eventType = pick(EVENT_TYPES, idx);
  const alert: Alert = {
    id: altId,
    title: `Simulated: ${eventType} - ${message}`,
    description: `Simulated alert from ${log.fields?.src_ip ?? 'unknown'}`,
    priority,
    status: 'new',
    eventType,
    source,
    severity: priority === 'critical' ? 9 : priority === 'high' ? 7 : 5,
    confidence: 70 + (idx % 25),
    firstSeen: now,
    lastSeen: now,
    sourceIp: (log.fields?.src_ip as string) ?? '192.168.1.1',
    destIp: '10.0.0.1',
    sourceUser: '',
    destUser: '',
    affectedAssets: [`HOST-${(idx % 50) + 1}`],
    iocs: [],
    relatedAlerts: [],
    tags: ['simulated'],
    detectionRule: 'Simulate-Activity',
    timeline: [
      { id: `tl-${Date.now()}`, timestamp: now, actor: 'System', action: 'ALERT_CREATED', details: 'Simulated activity' },
    ],
    comments: [],
  };
  store.alerts.unshift(alert);
  return { log, alert };
}
