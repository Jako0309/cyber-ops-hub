export type StreamItemType = 'task' | 'approval' | 'event' | 'log';

export type StreamStatus =
  | 'todo'
  | 'in_progress'
  | 'blocked'
  | 'done'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'open'
  | 'investigating'
  | 'resolved'
  | 'info'
  | 'warning'
  | 'error';

export type TimelineUpdate = {
  at: string; // ISO timestamp
  actor: string;
  message: string;
  status?: StreamStatus;
};

export type StreamItem = {
  id: string;
  type: StreamItemType;
  title: string;
  summary: string;
  createdAt: string; // ISO timestamp
  status: StreamStatus;
  assignee: string;
  source: string;
  tags: string[];
  updates: TimelineUpdate[];
};

export const mockUsers = ['张伟', '李雷', '韩梅梅', '王芳', '陈晨', '值班一组'];
const sources = ['SIEM', 'EDR', 'NDR', 'WAF', 'IAM', 'SOAR', 'Firewall', 'Proxy'];
const tagPool = [
  'phishing',
  'malware',
  'lateral',
  'policy',
  'access',
  'audit',
  'containment',
  'incident',
  'patch',
  'network',
];

function iso(ms: number) {
  return new Date(ms).toISOString();
}

function pick<T>(arr: readonly T[], idx: number): T {
  return arr[idx % arr.length] as T;
}

function tags(idx: number, n: number) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(pick(tagPool, idx + i * 3));
  return Array.from(new Set(out));
}

function makeTask(args: {
  idx: number;
  baseMs: number;
  id: string;
  title: string;
  summary: string;
  status: Extract<StreamStatus, 'todo' | 'in_progress' | 'blocked' | 'done'>;
}) {
  const assignee = pick(mockUsers, args.idx);
  const createdAt = iso(args.baseMs);
  const updates: TimelineUpdate[] = [
    { at: iso(args.baseMs + 2 * 60_000), actor: 'SOAR', message: '任务已创建', status: 'todo' },
    {
      at: iso(args.baseMs + 12 * 60_000),
      actor: '调度器',
      message: `已分配给 ${assignee}`,
      status: args.status === 'todo' ? 'todo' : 'in_progress',
    },
  ];

  if (args.status === 'in_progress' || args.status === 'blocked' || args.status === 'done') {
    updates.push({
      at: iso(args.baseMs + 28 * 60_000),
      actor: assignee,
      message: '开始处置：收集证据与影响范围',
      status: 'in_progress',
    });
  }
  if (args.status === 'blocked') {
    updates.push({
      at: iso(args.baseMs + 44 * 60_000),
      actor: assignee,
      message: '被阻塞：等待业务确认窗口/变更冻结解除',
      status: 'blocked',
    });
  }
  if (args.status === 'done') {
    updates.push({
      at: iso(args.baseMs + 58 * 60_000),
      actor: assignee,
      message: '已完成：处置闭环并记录复盘要点',
      status: 'done',
    });
  }

  return {
    id: args.id,
    type: 'task' as const,
    title: args.title,
    summary: args.summary,
    createdAt,
    status: args.status,
    assignee,
    source: pick(sources, args.idx + 1),
    tags: tags(args.idx, 3),
    updates,
  } satisfies StreamItem;
}

function makeApproval(args: {
  idx: number;
  baseMs: number;
  id: string;
  title: string;
  summary: string;
  status: Extract<StreamStatus, 'pending' | 'approved' | 'rejected'>;
}) {
  const assignee = pick(mockUsers, args.idx + 2);
  const reviewer = pick(mockUsers, args.idx + 4);
  const createdAt = iso(args.baseMs);
  const updates: TimelineUpdate[] = [
    { at: iso(args.baseMs + 1 * 60_000), actor: assignee, message: '提交审批', status: 'pending' },
    { at: iso(args.baseMs + 16 * 60_000), actor: reviewer, message: '审批人已查看', status: 'pending' },
  ];
  if (args.status === 'approved') {
    updates.push({
      at: iso(args.baseMs + 34 * 60_000),
      actor: reviewer,
      message: '审批通过：允许执行',
      status: 'approved',
    });
  } else if (args.status === 'rejected') {
    updates.push({
      at: iso(args.baseMs + 34 * 60_000),
      actor: reviewer,
      message: '审批驳回：补充风险评估与回滚方案后再提交',
      status: 'rejected',
    });
  }

  return {
    id: args.id,
    type: 'approval' as const,
    title: args.title,
    summary: args.summary,
    createdAt,
    status: args.status,
    assignee,
    source: 'IAM',
    tags: tags(args.idx, 2),
    updates,
  } satisfies StreamItem;
}

function makeEvent(args: {
  idx: number;
  baseMs: number;
  id: string;
  title: string;
  summary: string;
  status: Extract<StreamStatus, 'open' | 'investigating' | 'resolved'>;
  source: string;
}) {
  const assignee = pick(mockUsers, args.idx + 1);
  const createdAt = iso(args.baseMs);
  const updates: TimelineUpdate[] = [
    { at: iso(args.baseMs + 0 * 60_000), actor: args.source, message: '告警触发', status: 'open' },
    { at: iso(args.baseMs + 9 * 60_000), actor: 'SIEM', message: '完成初步关联：匹配规则与历史基线', status: 'open' },
  ];

  if (args.status === 'investigating' || args.status === 'resolved') {
    updates.push({
      at: iso(args.baseMs + 22 * 60_000),
      actor: assignee,
      message: '开始调查：确认告警上下文与影响资产',
      status: 'investigating',
    });
  }
  if (args.status === 'resolved') {
    updates.push({
      at: iso(args.baseMs + 47 * 60_000),
      actor: assignee,
      message: '处置完成：隔离/封禁/加固已执行，风险已下降',
      status: 'resolved',
    });
  }

  return {
    id: args.id,
    type: 'event' as const,
    title: args.title,
    summary: args.summary,
    createdAt,
    status: args.status,
    assignee,
    source: args.source,
    tags: tags(args.idx, 3),
    updates,
  } satisfies StreamItem;
}

function makeLog(args: {
  idx: number;
  baseMs: number;
  id: string;
  title: string;
  summary: string;
  status: Extract<StreamStatus, 'info' | 'warning' | 'error'>;
  source: string;
}) {
  const assignee = pick(mockUsers, args.idx + 3);
  const createdAt = iso(args.baseMs);
  const updates: TimelineUpdate[] = [
    { at: iso(args.baseMs + 0 * 60_000), actor: args.source, message: '日志写入', status: 'info' },
    {
      at: iso(args.baseMs + 6 * 60_000),
      actor: '解析器',
      message: '字段解析完成：提取 user/ip/ua/asset',
      status: args.status === 'info' ? 'info' : 'warning',
    },
  ];

  if (args.status === 'warning') {
    updates.push({
      at: iso(args.baseMs + 18 * 60_000),
      actor: '规则引擎',
      message: '命中轻度规则：异常频率/异常地理位置',
      status: 'warning',
    });
  }
  if (args.status === 'error') {
    updates.push({
      at: iso(args.baseMs + 18 * 60_000),
      actor: '规则引擎',
      message: '命中高危规则：疑似凭证喷洒/横向移动迹象',
      status: 'error',
    });
  }

  return {
    id: args.id,
    type: 'log' as const,
    title: args.title,
    summary: args.summary,
    createdAt,
    status: args.status,
    assignee,
    source: args.source,
    tags: tags(args.idx, 2),
    updates,
  } satisfies StreamItem;
}

const now = Date.now();

export const mockStreamItems: StreamItem[] = [
  makeEvent({
    idx: 0,
    baseMs: now - 1 * 75 * 60_000,
    id: 'EVT-1001',
    title: 'EDR：可疑 PowerShell 下载执行链',
    summary: '检测到编码 PowerShell 拉取远端 payload，涉及 2 台终端。',
    status: 'investigating',
    source: 'EDR',
  }),
  makeTask({
    idx: 1,
    baseMs: now - 2 * 75 * 60_000,
    id: 'TSK-2001',
    title: '隔离终端 HR-LAP-017 并采集内存镜像',
    summary: '与 EVT-1001 相关，需隔离并留存证据。',
    status: 'in_progress',
  }),
  makeApproval({
    idx: 2,
    baseMs: now - 3 * 75 * 60_000,
    id: 'APR-3001',
    title: '审批：临时放行 Git 访问到外网镜像源',
    summary: '为修复构建流水线需要临时放行 1 小时；附回滚方案。',
    status: 'pending',
  }),
  makeLog({
    idx: 3,
    baseMs: now - 4 * 75 * 60_000,
    id: 'LOG-4001',
    title: 'WAF：规则命中率突增（/api/login）',
    summary: '同一网段在 10 分钟内请求量升高，疑似撞库。',
    status: 'warning',
    source: 'WAF',
  }),
  makeEvent({
    idx: 4,
    baseMs: now - 5 * 75 * 60_000,
    id: 'EVT-1002',
    title: 'SIEM：VPN 登录失败暴增',
    summary: '多个账号在短时间内从不同 IP 反复失败。',
    status: 'open',
    source: 'SIEM',
  }),
  makeTask({
    idx: 5,
    baseMs: now - 6 * 75 * 60_000,
    id: 'TSK-2002',
    title: '对 VPN 登录失败告警进行账号排查与封禁策略调整',
    summary: '确认是否存在凭证喷洒，必要时触发强制 MFA。',
    status: 'todo',
  }),
  makeApproval({
    idx: 6,
    baseMs: now - 7 * 75 * 60_000,
    id: 'APR-3002',
    title: '审批：新增 SOC 值班账号（只读）',
    summary: '为外包审计提供 7 天只读访问；需最小权限。',
    status: 'approved',
  }),
  makeLog({
    idx: 7,
    baseMs: now - 8 * 75 * 60_000,
    id: 'LOG-4002',
    title: 'Firewall：出站到未知 ASN 的连接被阻断',
    summary: '策略阻断到可疑目的地 203.0.113.0/24 的访问。',
    status: 'info',
    source: 'Firewall',
  }),
  makeEvent({
    idx: 8,
    baseMs: now - 9 * 75 * 60_000,
    id: 'EVT-1003',
    title: 'NDR：DNS 隧道特征命中',
    summary: '检测到高熵子域名与异常查询频率。',
    status: 'investigating',
    source: 'NDR',
  }),
  makeTask({
    idx: 9,
    baseMs: now - 10 * 75 * 60_000,
    id: 'TSK-2003',
    title: '导出高熵 DNS 查询明细并核对资产归属',
    summary: '与 EVT-1003 关联，输出可行动 IOC 列表。',
    status: 'blocked',
  }),
  makeApproval({
    idx: 10,
    baseMs: now - 11 * 75 * 60_000,
    id: 'APR-3003',
    title: '审批：生产环境启用更严格的密码策略',
    summary: '最短长度提升到 14，启用常见密码库校验。',
    status: 'rejected',
  }),
  makeLog({
    idx: 11,
    baseMs: now - 12 * 75 * 60_000,
    id: 'LOG-4003',
    title: 'Proxy：下载可执行文件（.exe）',
    summary: '用户从新注册域名下载可执行文件，来源不明。',
    status: 'error',
    source: 'Proxy',
  }),
  makeEvent({
    idx: 12,
    baseMs: now - 13 * 75 * 60_000,
    id: 'EVT-1004',
    title: 'EDR：可疑进程注入行为',
    summary: '浏览器进程疑似被注入，触发防护策略。',
    status: 'resolved',
    source: 'EDR',
  }),
  makeTask({
    idx: 13,
    baseMs: now - 14 * 75 * 60_000,
    id: 'TSK-2004',
    title: '复核 EDR 误报可能性并更新白名单策略',
    summary: '对比基线行为与签名版本，减少噪声。',
    status: 'done',
  }),
  makeLog({
    idx: 14,
    baseMs: now - 15 * 75 * 60_000,
    id: 'LOG-4004',
    title: 'IAM：高权限账号提升请求',
    summary: '检测到短时提权并访问敏感资源。',
    status: 'warning',
    source: 'IAM',
  }),
  makeApproval({
    idx: 15,
    baseMs: now - 16 * 75 * 60_000,
    id: 'APR-3004',
    title: '审批：临时提升 DBA 权限用于故障排障',
    summary: '需 30 分钟窗口，操作留痕与回收。',
    status: 'approved',
  }),
  makeEvent({
    idx: 16,
    baseMs: now - 17 * 75 * 60_000,
    id: 'EVT-1005',
    title: 'SIEM：异常地理位置登录',
    summary: '同一账号在 15 分钟内从不同国家登录成功。',
    status: 'open',
    source: 'SIEM',
  }),
  makeTask({
    idx: 17,
    baseMs: now - 18 * 75 * 60_000,
    id: 'TSK-2005',
    title: '对异常地理位置登录执行强制登出与重置令牌',
    summary: '冻结会话并触发 MFA 再验证。',
    status: 'in_progress',
  }),
  makeLog({
    idx: 18,
    baseMs: now - 19 * 75 * 60_000,
    id: 'LOG-4005',
    title: 'Caddy：/healthz 访问量上升',
    summary: '监控探测频率提升，需确认是否误配置探针。',
    status: 'info',
    source: 'Caddy',
  }),
  makeApproval({
    idx: 19,
    baseMs: now - 20 * 75 * 60_000,
    id: 'APR-3005',
    title: '审批：新增外包人员 VPN 访问（受限）',
    summary: '仅允许访问跳板机与工单系统；限制时段。',
    status: 'pending',
  }),
  makeEvent({
    idx: 20,
    baseMs: now - 21 * 75 * 60_000,
    id: 'EVT-1006',
    title: 'NDR：内部 SMB 扫描特征',
    summary: '同一资产向多个主机尝试 445 连接。',
    status: 'investigating',
    source: 'NDR',
  }),
  makeTask({
    idx: 21,
    baseMs: now - 22 * 75 * 60_000,
    id: 'TSK-2006',
    title: '确认 SMB 扫描源资产并执行隔离/封禁',
    summary: '关联资产清单与最近补丁状态。',
    status: 'todo',
  }),
  makeLog({
    idx: 22,
    baseMs: now - 23 * 75 * 60_000,
    id: 'LOG-4006',
    title: 'WAF：拦截到 SQLi payload',
    summary: '参数中包含典型 UNION SELECT 片段。',
    status: 'error',
    source: 'WAF',
  }),
  makeApproval({
    idx: 23,
    baseMs: now - 24 * 75 * 60_000,
    id: 'APR-3006',
    title: '审批：变更防火墙出站策略（新增黑名单）',
    summary: '根据最新 IOC 增加 12 条阻断规则。',
    status: 'approved',
  }),
  makeEvent({
    idx: 24,
    baseMs: now - 25 * 75 * 60_000,
    id: 'EVT-1007',
    title: 'EDR：可疑计划任务创建',
    summary: '检测到新建计划任务在凌晨执行未知脚本。',
    status: 'resolved',
    source: 'EDR',
  }),
  makeTask({
    idx: 25,
    baseMs: now - 26 * 75 * 60_000,
    id: 'TSK-2007',
    title: '针对计划任务告警补充主机基线与持久化排查项',
    summary: '完善检查清单并更新响应手册。',
    status: 'done',
  }),
  makeLog({
    idx: 26,
    baseMs: now - 27 * 75 * 60_000,
    id: 'LOG-4007',
    title: 'Firewall：入站端口扫描被限速',
    summary: '来自外部 IP 的端口扫描触发限速策略。',
    status: 'warning',
    source: 'Firewall',
  }),
  makeApproval({
    idx: 27,
    baseMs: now - 28 * 75 * 60_000,
    id: 'APR-3007',
    title: '审批：紧急打补丁（OpenSSL）',
    summary: '受影响组件需 24 小时内完成升级与回归。',
    status: 'pending',
  }),
  makeEvent({
    idx: 28,
    baseMs: now - 29 * 75 * 60_000,
    id: 'EVT-1008',
    title: 'SIEM：审计日志缺失（采集链路中断）',
    summary: '部分系统日志在 30 分钟窗口未入库。',
    status: 'resolved',
    source: 'SIEM',
  }),
  makeTask({
    idx: 29,
    baseMs: now - 30 * 75 * 60_000,
    id: 'TSK-2008',
    title: '恢复审计日志采集并补采缺失窗口',
    summary: '修复采集 Agent 并重放缓存队列。',
    status: 'in_progress',
  }),
];

