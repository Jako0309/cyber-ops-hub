import type {
  Alert,
  IOC,
  IncidentTicket,
  DashboardStats,
  TimelineEvent,
  Comment,
  AssetRisk,
  ThreatActor,
  LogEntry,
  AlertPriority,
  AlertStatus,
  EventType,
  IOCType,
  TicketStatus,
} from './siemTypes';

// ============ 工具函数 ============
function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function pick<T>(arr: readonly T[], idx: number): T {
  return arr[idx % arr.length] as T;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const actorList = ['APT-29', 'Lazarus Group', 'FIN7', 'Mustang Panda', 'OceanLotus'];
const eventTypes: EventType[] = ['malware', 'phishing', 'ddos', 'brute_force', 'lateral_move', 'data_exfil', 'privilege_esc', 'suspicious', 'policy_violation'];
const priorities: AlertPriority[] = ['critical', 'high', 'medium', 'low'];
const statuses: AlertStatus[] = ['new', 'acknowledged', 'assigned', 'in_progress', 'resolved', 'false_positive', 'suppressed'];
const sources = ['SIEM', 'EDR', 'WAF', 'NDR', 'Firewall', 'IDS', 'DLP'];
const users = ['张伟', '李雷', '韩梅梅', '王芳', '陈晨', '值班一组', 'SOC-01'];
const teams = ['威胁狩猎组', '事件响应组', '威胁情报组', '安全运营中心'];

const mitreTactics = [
  'Initial Access',
  'Execution',
  'Persistence',
  'Privilege Escalation',
  'Defense Evasion',
  'Credential Access',
  'Discovery',
  'Lateral Movement',
  'Collection',
  'Command and Control',
  'Exfiltration',
  'Impact',
];

const mitreTechniques = [
  'Spearphishing Link',
  'PowerShell',
  'Scheduled Task',
  'Process Injection',
  'SMB/Windows Admin Shares',
  'Credential Dumping',
  'Remote Services',
  'Data Staged',
  'Exfiltration Over C2 Channel',
  'Data Encrypted for Impact',
];

const ruleNames = [
  'Mitre-T1566.002-System-Compromise',
  'WAF-SQLi-Detection-v2',
  'EDR-Suspicious-Process-Chain',
  'NDR-DNS-Tunneling-001',
  'DLP-Data-Exfil-001',
  'Brute-Force-Detection-Thresh-5',
];

const tags = ['phishing', 'malware', 'lateral', 'policy', 'access', 'audit', 'containment', 'incident', 'patch', 'network', 'ransomware'];

// ============ 生成 IOC ============
function generateIOC(idx: number, alertId: string): IOC {
  const types: IOCType[] = ['ip', 'domain', 'url', 'hash', 'email'];
  const type = pick(types, idx);
  const values: Record<IOCType, string[]> = {
    ip: ['192.168.1.100', '10.0.0.55', '172.16.0.233', '203.0.113.42', '185.14.21.98'],
    domain: ['malicious-domain.xyz', 'evil-site.com', 'c2-server.net', 'phishing-login.org'],
    url: ['http://evil-site.com/payload', 'https://c2-server.com/command', 'ftp://dropzone.net/file.exe'],
    hash: ['a1b2c3d4e5f6...', '7f8e9d0c1b2a3...', '9e8d7c6f5e4a3b...'],
    email: ['hacker@evil.com', 'spoofed@phishing.net'],
  };
  const value = pick(values[type], idx);

  return {
    id: `IOC-${idx}`,
    type,
    value,
    description: `${type.toUpperCase()} detected in alert ${alertId}`,
    source: pick(['ThreatIntel', 'VirusTotal', 'CrowdStrike', 'Mandiant'], idx),
    confidence: randomInt(60, 95),
    firstSeen: iso(Date.now() - randomInt(1, 30) * 24 * 60 * 60 * 1000),
    lastSeen: iso(Date.now() - randomInt(0, 24) * 60 * 60 * 1000),
    relatedAlerts: [alertId],
    threatTypes: randomChoice(eventTypes).split(','),
    isActive: Math.random() > 0.3,
  };
}

// ============ 生成告警 ============
function generateAlert(idx: number): Alert {
  const id = `ALT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(idx + 1).padStart(4, '0')}`;
  const priority = pick(priorities, idx);
  const status = pick(statuses, idx);
  const eventType = pick(eventTypes, idx);
  const severity = priority === 'critical' ? randomInt(9, 10) : priority === 'high' ? randomInt(7, 8) : priority === 'medium' ? randomInt(5, 6) : randomInt(1, 4);
  const firstSeen = iso(Date.now() - randomInt(5, 60) * 60 * 1000);
  const lastSeen = iso(Date.now() - randomInt(0, 5) * 60 * 1000);
  const confidence = randomInt(50, 95);

  // 生成 IOC
  const iocs = [generateIOC(idx, id)];

  // 生成时间线
  const timeline: TimelineEvent[] = [
    {
      id: `tl-${idx}-1`,
      timestamp: firstSeen,
      actor: pick(sources, idx),
      action: 'ALERT_TRIGGERED',
      details: `Detection rule ${pick(ruleNames, idx)} matched`,
    },
  ];

  if (status !== 'new') {
    timeline.push({
      id: `tl-${idx}-2`,
      timestamp: iso(Date.parse(firstSeen) + randomInt(1, 10) * 60 * 1000),
      actor: 'SOC Analyst',
      action: 'ALERT_ACKNOWLEDGED',
      details: 'Alert acknowledged by security analyst',
    });
  }

  if (status === 'assigned' || status === 'in_progress' || status === 'resolved') {
    timeline.push({
      id: `tl-${idx}-3`,
      timestamp: iso(Date.parse(firstSeen) + randomInt(10, 30) * 60 * 1000),
      actor: pick(users, idx),
      action: 'INCIDENT_ASSIGNED',
      details: `Assigned to ${pick(users, idx)}`,
    });
  }

  if (status === 'resolved') {
    timeline.push({
      id: `tl-${idx}-4`,
      timestamp: iso(Date.parse(firstSeen) + randomInt(30, 120) * 60 * 1000),
      actor: pick(users, idx),
      action: 'THREAT_CONTAINED',
      details: 'Threat successfully contained and remediated',
    });
  }

  // 生成关联告警（仅引用 ID，避免递归）
  const relatedId = `ALT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String((idx % 49) + 2).padStart(4, '0')}`;
  const relatedAlerts = randomInt(0, 3) > 0 ? [relatedId] : [];

  return {
    id,
    title: `${eventType.toUpperCase()}: ${pick(['Detected suspicious activity', 'Potential security incident', 'Threat detected'], idx)}`,
    description: `Suspicious activity detected from ${pick(['192.168.1.', '10.0.0.', '172.16.0.'], idx)}${randomInt(1, 254)}`,
    priority,
    status,
    eventType,
    source: pick(sources, idx),
    severity,
    confidence,
    firstSeen,
    lastSeen,
    sourceIp: `192.168.${randomInt(1, 254)}.${randomInt(1, 254)}`,
    destIp: `10.0.${randomInt(1, 254)}.${randomInt(1, 254)}`,
    sourceUser: randomChoice(['user_' + randomInt(1, 100), 'admin', 'system', '']),
    destUser: randomChoice(['user_' + randomInt(1, 100), 'admin', '']),
    affectedAssets: [`HOST-${randomInt(1, 50)}`, `SERVER-${randomInt(1, 20)}`],
    iocs,
    relatedAlerts,
    assignedTo: status !== 'new' ? pick(users, idx) : undefined,
    assigneeTeam: status !== 'new' ? pick(teams, idx) : undefined,
    tags: [pick(tags, idx), pick(tags, idx + 1)],
    detectionRule: pick(ruleNames, idx),
    mitreTactics: [pick(mitreTactics, idx)],
    mitreTechniques: [pick(mitreTechniques, idx)],
    timeline,
    playbook: status === 'resolved' ? pick(['containment-playbook-v1', 'malware-remediation-v2'], idx) : undefined,
    comments: status !== 'new' ? [{
      id: `cmt-${idx}`,
      author: pick(users, idx),
      content: 'Initial investigation notes added',
      createdAt: iso(Date.parse(firstSeen) + randomInt(5, 15) * 60 * 1000),
    }] : [],
  };
}

// ============ 生成工单 ============
function generateTicket(idx: number, alertId: string): IncidentTicket {
  const status: TicketStatus = randomChoice(['open', 'assigned', 'in_progress', 'resolved', 'closed']);
  const priority: TicketPriority = randomChoice(['p1', 'p2', 'p3', 'p4']);
  const createdAt = iso(Date.now() - randomInt(1, 24) * 60 * 60 * 1000);
  const slaHours = priority === 'p1' ? 1 : priority === 'p2' ? 4 : priority === 'p3' ? 24 : 72;
  const resolvedTime = status === 'resolved' || status === 'closed' ? iso(Date.parse(createdAt) + randomInt(1, slaHours) * 60 * 60 * 1000) : undefined;
  const actualResolution = resolvedTime ? Math.round((Date.parse(resolvedTime) - Date.parse(createdAt)) / (60 * 60 * 1000)) : undefined;
  const slaMet = actualResolution !== undefined ? actualResolution <= slaHours : undefined;

  return {
    id: `INC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(idx + 1).padStart(4, '0')}`,
    alertId,
    title: `Incident from ${alertId}`,
    description: 'Threat investigation and response activities',
    status,
    priority,
    severity: String(randomInt(1, 5)) as '1' | '2' | '3' | '4' | '5',
    createdAt,
    updatedAt: iso(Date.now()),
    createdBy: pick(users, idx),
    assignedTo: status !== 'open' ? pick(users, idx) : undefined,
    assignedTeam: status !== 'open' ? pick(teams, idx) : undefined,
    estimatedResolution: iso(Date.parse(createdAt) + slaHours * 60 * 60 * 1000),
    actualResolution: resolvedTime,
    resolutionTime: actualResolution,
    slaMet,
    steps: status === 'resolved' || status === 'closed' ? [
      {
        id: `step-${idx}-1`,
        stepNumber: 1,
        title: 'Containment',
        description: 'Isolate affected systems',
        status: 'completed',
        completedAt: iso(Date.parse(createdAt) + 30 * 60 * 1000),
        completedBy: pick(users, idx),
      },
      {
        id: `step-${idx}-2`,
        stepNumber: 2,
        title: 'Investigation',
        description: 'Analyze threat and impact',
        status: 'completed',
        completedAt: iso(Date.parse(createdAt) + 120 * 60 * 1000),
        completedBy: pick(users, idx),
      },
      {
        id: `step-${idx}-3`,
        stepNumber: 3,
        title: 'Remediation',
        description: 'Remove threat and patch vulnerabilities',
        status: 'completed',
        completedAt: resolvedTime,
        completedBy: pick(users, idx),
      },
    ] : [],
    attachments: [],
    tags: ['incident', pick(tags, idx)],
  };
}

// ============ 生成资产风险 ============
function generateAssetRisk(idx: number): AssetRisk {
  return {
    assetId: `AST-${String(idx + 1).padStart(4, '0')}`,
    assetName: pick([`HOST-${randomInt(1, 50)}`, `SERVER-${randomInt(1, 20)}`, `APP-${randomInt(1, 10)}`], idx),
    assetType: randomChoice(['server', 'workstation', 'network', 'application']),
    riskScore: randomInt(10, 95),
    alertCount: randomInt(0, 20),
    lastAlertTime: iso(Date.now() - randomInt(0, 48) * 60 * 60 * 1000),
    vulnerabilities: randomInt(0, 15),
  };
}

// ============ 生成威胁行为者 ============
function generateThreatActor(idx: number): ThreatActor {
  const countries = ['China', 'Russia', 'North Korea', 'Iran', 'Turkey', 'Vietnam'];
  return {
    id: `TA-${idx}`,
    name: pick(actorList, idx),
    alias: [pick(['Group A', 'Operation ' + String.fromCharCode(65 + idx), 'APT-' + (idx + 1)], idx)],
    origin: pick(countries, idx),
    attackCount: randomInt(5, 100),
    lastSeen: iso(Date.now() - randomInt(1, 30) * 24 * 60 * 60 * 1000),
    tactics: [pick(mitreTactics, idx), pick(mitreTactics, idx + 1)],
    description: `State-sponsored threat actor known for ${pick(['cyber espionage', 'financial theft', 'disruption'], idx)}`,
  };
}

// ============ 生成日志条目 ============
function generateLogEntry(idx: number): LogEntry {
  const levels = ['debug', 'info', 'warning', 'error', 'critical'];
  const level = randomChoice(levels);

  return {
    id: `LOG-${String(idx + 1).padStart(6, '0')}`,
    timestamp: iso(Date.now() - randomInt(0, 60) * 60 * 1000),
    level: level as 'debug' | 'info' | 'warning' | 'error' | 'critical',
    source: pick(sources, idx),
    message: `Log entry ${idx + 1} - ${randomChoice(['Connection established', 'Authentication attempt', 'File access', 'Process execution', 'Network traffic'])}`,
    raw: `[${new Date().toISOString()}] ${level.toUpperCase()}: ${pick(sources, idx)}: Log entry ${idx + 1}`,
    fields: {
      user_id: randomChoice(['user_' + randomInt(1, 100), 'admin', 'system', '']),
      src_ip: `192.168.${randomInt(1, 254)}.${randomInt(1, 254)}`,
      dest_ip: `10.0.${randomInt(1, 254)}.${randomInt(1, 254)}`,
      action: randomChoice(['LOGIN', 'READ', 'WRITE', 'DELETE', 'EXECUTE']),
      result: randomChoice(['SUCCESS', 'FAILURE', 'PENDING']),
    },
  };
}

// ============ 生成仪表盘统计 ============
function generateTrendData(): { alertsTrend: any[], threatsTrend: any[] } {
  const now = Date.now();
  const alertsTrend = Array.from({ length: 24 }, (_, i) => ({
    timestamp: iso(now - (23 - i) * 60 * 60 * 1000),
    value: randomInt(5, 30),
  }));

  const threatsTrend = Array.from({ length: 7 }, (_, i) => ({
    timestamp: iso(now - (6 - i) * 24 * 60 * 60 * 1000),
    value: randomInt(2, 15),
  }));

  return { alertsTrend, threatsTrend };
}

// ============ 导出数据 ============
const alerts = Array.from({ length: 50 }, (_, i) => generateAlert(i));
const tickets = Array.from({ length: 20 }, (_, i) => generateTicket(i, alerts[i % alerts.length]?.id || alerts[0].id));
const assetRisks = Array.from({ length: 10 }, (_, i) => generateAssetRisk(i));
const threatActors = Array.from({ length: 5 }, (_, i) => generateThreatActor(i));
const logEntries = Array.from({ length: 100 }, (_, i) => generateLogEntry(i));
const { alertsTrend, threatsTrend } = generateTrendData();

export const dashboardStats: DashboardStats = {
  totalAlerts: alerts.length,
  criticalAlerts: alerts.filter(a => a.priority === 'critical').length,
  highAlerts: alerts.filter(a => a.priority === 'high').length,
  mediumAlerts: alerts.filter(a => a.priority === 'medium').length,
  lowAlerts: alerts.filter(a => a.priority === 'low').length,
  newAlerts: alerts.filter(a => a.status === 'new').length,
  acknowledgedAlerts: alerts.filter(a => a.status === 'acknowledged').length,
  assignedAlerts: alerts.filter(a => a.status === 'assigned').length,
  inProgressAlerts: alerts.filter(a => a.status === 'in_progress').length,
  resolvedAlerts: alerts.filter(a => a.status === 'resolved').length,
  falsePositiveAlerts: alerts.filter(a => a.status === 'false_positive').length,
  suppressedAlerts: alerts.filter(a => a.status === 'suppressed').length,
  avgResolutionTime: 45,
  openTickets: tickets.filter(t => t.status === 'open').length,
  inProgressTickets: tickets.filter(t => t.status === 'in_progress').length,
  resolvedTickets: tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length,
  slaBreached: tickets.filter(t => t.slaMet === false).length,
  alertsTrend,
  threatsTrend,
  topAttackedAssets: assetRisks.slice(0, 5),
  topThreatActors: threatActors.slice(0, 3),
};

export const siemAlerts = alerts;
export const siemTickets = tickets;
export const siemAssetRisks = assetRisks;
export const siemThreatActors = threatActors;
export const siemLogEntries = logEntries;
