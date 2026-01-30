/**
 * SIEM 系统核心数据模型
 */

// ============ 告警优先级 ============
export type AlertPriority =
  | 'critical'  // 严重 - 需要立即响应
  | 'high'      // 高 - 需要快速处理
  | 'medium'    // 中 - 需要关注
  | 'low';       // 低 - 信息性

// ============ 告警状态 ============
export type AlertStatus =
  | 'new'        // 新告警 - 未处理
  | 'acknowledged'  // 已确认 - 安全分析师已查看
  | 'assigned'    // 已分配 - 已分配给负责人
  | 'in_progress'  // 处理中 - 正在调查
  | 'resolved'    // 已解决 - 威胁已清除
  | 'false_positive' // 误报 - 确认为误报
  | 'suppressed';  // 已抑制 - 规则抑制

// ============ 事件类型 ============
export type EventType =
  | 'malware'     // 恶意软件
  | 'phishing'     // 钓鱼攻击
  | 'ddos'         // DDoS 攻击
  | 'brute_force'  // 暴力破解
  | 'lateral_move' // 横向移动
  | 'data_exfil'   // 数据渗出
  | 'privilege_esc' // 权限提升
  | 'suspicious'   // 可疑活动
  | 'policy_violation'; // 策略违规

// ============ IOC 类型 ============
export type IOCType =
  | 'ip'
  | 'domain'
  | 'url'
  | 'hash'
  | 'email'
  | 'file_path';

// ============ 工单状态 ============
export type TicketStatus =
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'waiting'
  | 'resolved'
  | 'closed';

// ============ 工单优先级 ============
export type TicketPriority =
  | 'p1'  // 紧急 - 1 小时内响应
  | 'p2'  // 高 - 4 小时内响应
  | 'p3'  // 中 - 1 天内响应
  | 'p4'; // 低 - 3 天内响应

// ============ 告警实体 ============
export interface Alert {
  id: string;                      // 告警 ID: ALT-YYYYMMDD-XXXX
  title: string;                   // 告警标题
  description: string;              // 详细描述
  priority: AlertPriority;           // 优先级
  status: AlertStatus;             // 当前状态
  eventType: EventType;             // 事件类型
  source: string;                  // 来源系统: SIEM/EDR/WAF/NDR/Firewall
  severity: number;                 // 严重程度 1-10
  confidence: number;               // 置信度 0-100
  firstSeen: string;               // ISO 时间戳
  lastSeen: string;                // ISO 时间戳
  sourceIp: string;                // 源 IP 地址
  destIp: string;                  // 目标 IP 地址
  sourceUser: string;              // 源用户名
  destUser: string;                // 目标用户名
  affectedAssets: string[];         // 受影响资产列表
  iocs: IOC[];                    // 关联的 IOC
  relatedAlerts: string[];         // 关联告警 ID
  assignedTo?: string;             // 分配给谁
  assigneeTeam?: string;           // 分配团队
  tags: string[];                 // 自定义标签
  detectionRule: string;            // 检测规则名称
  mitreTactics?: string[];         // MITRE ATT&CK 战术
  mitreTechniques?: string[];       // MITRE ATT&CK 技术
  timeline: TimelineEvent[];        // 时间线（含 audit trail）
  playbook?: string;               // 关联 Playbook
  comments: Comment[];             // 评论
  resolvedAt?: string;             // 解决时间 ISO，用于计算 Avg Resolution
}

// ============ IOC 实体 ============
export interface IOC {
  id: string;
  type: IOCType;
  value: string;
  description: string;
  source: string;                 // 情报来源
  confidence: number;              // 置信度
  firstSeen: string;
  lastSeen: string;
  relatedAlerts: string[];         // 关联告警
  threatTypes: string[];          // 威胁类型
  isActive: boolean;              // 是否活跃
}

// ============ 时间线事件 ============
export interface TimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  metadata?: Record<string, any>;
}

// ============ 评论 ============
export interface Comment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
  attachments?: string[];
}

// ============ 响应工单 ============
export interface IncidentTicket {
  id: string;                    // 工单 ID: INC-YYYYMMDD-XXXX
  alertId: string;               // 关联告警 ID
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  severity: '1' | '2' | '3' | '4' | '5';
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  assignedTo?: string;
  assignedTeam?: string;
  estimatedResolution?: string;  // 预计解决时间
  actualResolution?: string;      // 实际解决时间
  resolutionTime?: number;       // 解决时间（小时）
  slaMet?: boolean;            // 是否满足 SLA
  steps: IncidentStep[];        // 处理步骤
  attachments: string[];
  tags: string[];
}

// ============ 工单步骤 ============
export interface IncidentStep {
  id: string;
  stepNumber: number;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt?: string;
  completedBy?: string;
}

// ============ 仪表盘统计 ============
export interface DashboardStats {
  // 告警统计
  totalAlerts: number;
  criticalAlerts: number;
  highAlerts: number;
  mediumAlerts: number;
  lowAlerts: number;
  newAlerts: number;
  acknowledgedAlerts: number;
  assignedAlerts: number;
  inProgressAlerts: number;
  resolvedAlerts: number;
  falsePositiveAlerts: number;
  suppressedAlerts: number;
  avgResolutionTime: number;   // 平均解决时间（分钟）

  // 工单统计
  openTickets: number;
  inProgressTickets: number;
  resolvedTickets: number;
  slaBreached: number;

  // 趋势数据
  alertsTrend: TrendDataPoint[];
  threatsTrend: TrendDataPoint[];

  // 顶部资产
  topAttackedAssets: AssetRisk[];
  topThreatActors: ThreatActor[];
}

// ============ 趋势数据点 ============
export interface TrendDataPoint {
  timestamp: string;
  value: number;
  category?: string;
}

// ============ 资产风险 ============
export interface AssetRisk {
  assetId: string;
  assetName: string;
  assetType: 'server' | 'workstation' | 'network' | 'application';
  riskScore: number;           // 风险评分 0-100
  alertCount: number;
  lastAlertTime: string;
  vulnerabilities: number;
}

// ============ 威胁行为者 ============
export interface ThreatActor {
  id: string;
  name: string;
  alias: string[];
  origin: string;              // 来源国家/地区
  attackCount: number;
  lastSeen: string;
  tactics: string[];
  description: string;
}

// ============ 日志条目 ============
export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'debug' | 'info' | 'warning' | 'error' | 'critical';
  source: string;
  message: string;
  raw: string;
  fields: Record<string, any>;
}

// ============ 搜索过滤器 ============
export interface SearchFilter {
  timeRange: {
    start: string;
    end: string;
  };
  priority?: AlertPriority[];
  status?: AlertStatus[];
  eventType?: EventType[];
  source?: string[];
  sourceIp?: string;
  destIp?: string;
  tags?: string[];
  freeText?: string;
}
