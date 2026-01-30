'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCopilot } from '../contexts/CopilotContext';
import type { DashboardStats } from '../../src/lib/siemTypes';
import { dashboardStats as fallbackStats } from '../../src/lib/siemMockData';
import 'tdesign-react/dist/tdesign.css';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';

const PRIORITY_COLORS = [
  { key: 'critical', color: '#dc2626' },
  { key: 'high', color: '#ea580c' },
  { key: 'medium', color: '#f59e0b' },
  { key: 'low', color: '#0ea5e9' },
];

const STATUS_COLORS: Record<string, string> = {
  New: '#f59e0b',           // 琥珀 - 新告警
  Acknowledged: '#0ea5e9',  // 蓝 - 已确认
  Assigned: '#6366f1',      // 靛蓝 - 已分配
  'In Progress': '#a855f7', // 紫 - 处理中
  Resolved: '#22c55e',      // 绿 - 已解决
  'False Positive': '#94a3b8', // 灰 - 误报
  Suppressed: '#64748b',    // 深灰 - 已抑制
};

const STATUS_ORDER: readonly string[] = [
  'New', 'Acknowledged', 'Assigned', 'In Progress', 'Resolved', 'False Positive', 'Suppressed',
];

/* Tooltip 高对比度：亮底白字/深字 + 大字号 + 明显边框与阴影，深色背景下非常醒目 */
const TOOLTIP_STYLE: React.CSSProperties = {
  background: 'linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%)',
  border: '2px solid #0ea5e9',
  borderRadius: 12,
  color: '#0f172a',
  fontSize: 15,
  fontWeight: 700,
  padding: '14px 18px',
  boxShadow: '0 12px 32px rgba(0,0,0,0.6), 0 0 24px rgba(14,165,233,0.5), inset 0 1px 0 rgba(255,255,255,0.8)',
  minWidth: 140,
};

function PieTooltipContent({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number; payload?: { name: string } }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const name = p.payload?.name ?? p.name;
  const value = p.value as number;
  return (
    <div style={TOOLTIP_STYLE}>
      <span style={{ color: '#475569', marginRight: 8, fontSize: 13 }}>{name}</span>
      <span style={{ color: '#0f172a', fontSize: 20 }}>{value}</span>
    </div>
  );
}

function AreaTooltipContent({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value ?? 0;
  return (
    <div style={TOOLTIP_STYLE}>
      <span style={{ color: '#475569', marginRight: 8, fontSize: 13 }}>{label ?? 'Alerts'}</span>
      <span style={{ color: '#0f172a', fontSize: 20 }}>{value}</span>
    </div>
  );
}

function StatusPieTooltipContent({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number }>;
  total: number;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const name = p?.name ?? '';
  const value = Number(p?.value) ?? 0;
  const percent = total > 0 ? ((100 * value) / total).toFixed(1) : '0';
  return (
    <div
      className="font-mono"
      style={{
        background: 'rgba(15,23,42,0.95)',
        border: '1px solid rgba(34,197,94,0.5)',
        borderRadius: 8,
        padding: '10px 14px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.5), 0 0 16px rgba(34,197,94,0.2)',
        minWidth: 160,
      }}
    >
      <div style={{ color: 'var(--siem-success)', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 1 }}>Status</div>
      <div style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{name}</div>
      <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
        <span style={{ color: 'var(--text-muted)' }}>Count</span>
        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{value}</span>
        <span style={{ color: 'var(--text-muted)' }}>Percent</span>
        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{percent}%</span>
      </div>
    </div>
  );
}

type TaskItem = { id: string; title: string; done: boolean; createdAt: number };

const STORAGE_KEY = 'siem-dashboard-tasks';

function loadTasks(): TaskItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveTasks(tasks: TaskItem[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

const PRIORITY_TO_QUERY: Record<string, string> = { Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low' };
const STATUS_TO_QUERY: Record<string, string> = { New: 'new', Acknowledged: 'acknowledged', Assigned: 'assigned', 'In Progress': 'in_progress', Resolved: 'resolved', 'False Positive': 'false_positive', Suppressed: 'suppressed' };

export default function DashboardPage() {
  const router = useRouter();
  const { openCopilot } = useCopilot();
  const [stats, setStats] = useState<DashboardStats | null>(fallbackStats);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [mounted, setMounted] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simulateToast, setSimulateToast] = useState<{ count: number; critical: number } | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/mock/stats', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      } else {
        setStats(fallbackStats);
      }
    } catch {
      setStats(fallbackStats);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    setMounted(true);
    setTasks(loadTasks());
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (simulating) {
      const t = setInterval(async () => {
        try {
          const res = await fetch('/api/mock/simulate', { method: 'POST' });
          if (res.ok) {
            const data = await res.json();
            const critical = data.alert?.priority === 'critical' ? 1 : 0;
            setSimulateToast((prev) => prev ? { count: prev.count + 1, critical: prev.critical + critical } : { count: 1, critical });
          }
          await fetchStats();
        } catch {}
      }, 4000);
      return () => clearInterval(t);
    } else {
      setSimulateToast(null);
    }
  }, [simulating, fetchStats]);

  useEffect(() => {
    if (mounted) saveTasks(tasks);
  }, [mounted, tasks]);

  const addTask = () => {
    const t = newTaskTitle.trim();
    if (!t) return;
    setTasks((prev) => [
      ...prev,
      { id: `task-${Date.now()}`, title: t, done: false, createdAt: Date.now() },
    ]);
    setNewTaskTitle('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const removeTask = (id: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRefresh = async () => {
    setLastUpdated(new Date());
    setCurrentTime(new Date());
    await fetchStats();
  };

  const handlePiePriorityClick = (data: { name?: string }) => {
    const q = data?.name && PRIORITY_TO_QUERY[data.name];
    if (q) router.push(`/alerts?priority=${q}`);
  };
  const handlePieStatusClick = (data: { name?: string }) => {
    const q = data?.name && STATUS_TO_QUERY[data.name];
    if (q) router.push(`/alerts?status=${q}`);
  };

  if (stats == null) {
    return (
      <div className="siem-page flex items-center justify-center min-h-screen" style={{ background: 'var(--bg-primary)' }}>
        <div className="text-lg font-mono" style={{ color: 'var(--text-muted)' }}>Loading...</div>
      </div>
    );
  }

  const priorityPieData = [
    { name: 'Critical', value: stats.criticalAlerts },
    { name: 'High', value: stats.highAlerts },
    { name: 'Medium', value: stats.mediumAlerts },
    { name: 'Low', value: stats.lowAlerts },
  ].filter((d) => d.value > 0);

  const statusCounts: Record<string, number> = {
    New: Number(stats.newAlerts) || 0,
    Acknowledged: Number(stats.acknowledgedAlerts) || 0,
    Assigned: Number(stats.assignedAlerts) || 0,
    'In Progress': Number(stats.inProgressAlerts) || 0,
    Resolved: Number(stats.resolvedAlerts) || 0,
    'False Positive': Number(stats.falsePositiveAlerts) || 0,
    Suppressed: Number(stats.suppressedAlerts) || 0,
  };
  const statusLegendList = STATUS_ORDER.map((name) => ({
    name,
    count: statusCounts[name] ?? 0,
    fill: STATUS_COLORS[name] ?? '#64748b',
  }));
  const statusTotal = statusLegendList.reduce((s, d) => s + d.count, 0);
  const statusPieDataForChart =
    statusTotal > 0
      ? statusLegendList.filter((d) => d.count > 0).map((d) => ({ name: d.name, value: d.count, fill: d.fill }))
      : [{ name: 'N/A', value: 1, fill: '#64748b' }];

  const trendData = stats.alertsTrend?.slice(-12).map((p) => ({
    time: new Date(p.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    alerts: p.value,
  })) ?? [];

  const doneCount = tasks.filter((t) => t.done).length;
  const totalTasks = tasks.length;

  return (
    <div className="siem-page">
      <div className="siem-scanlines" aria-hidden />
      <div className="siem-grid-bg" aria-hidden />
      <div className="siem-glow-bg" aria-hidden />

      <main className={`relative z-10 pt-20 px-6 pb-8 siem-scrollbar ${openCopilot ? 'pr-[380px]' : ''}`} style={{ minHeight: '100vh', overflow: 'auto' }}>
        <div className="mb-6 flex items-end justify-between flex-wrap gap-4 siem-animate-in">
          <div>
            <h1 className="siem-display-title mb-2">
              SECURITY OPERATIONS CENTER
            </h1>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="siem-section-label siem-live-pulse" style={{ color: 'var(--text-secondary)' }}>
                Live: {currentTime.toLocaleString('zh-CN')}
              </span>
              <span className="text-sm font-mono" style={{ color: 'var(--text-muted)' }}>
                Last refreshed: {lastUpdated.toLocaleString('zh-CN')}
              </span>
              <button
                type="button"
                onClick={handleRefresh}
                className="px-3 py-1.5 rounded text-xs font-mono font-medium transition-all hover:opacity-90"
                style={{
                  background: 'var(--siem-primary)',
                  color: 'var(--bg-primary)',
                  border: '1px solid var(--siem-primary)',
                }}
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setSimulating((s) => !s)}
                className="px-3 py-1.5 rounded text-xs font-mono font-medium transition-all hover:opacity-90"
                style={{
                  background: simulating ? 'var(--siem-warning)' : 'var(--bg-tertiary)',
                  color: simulating ? '#000' : 'var(--text-primary)',
                  border: `1px solid ${simulating ? 'var(--siem-warning)' : 'var(--border-primary)'}`,
                }}
              >
                {simulating ? 'Stop Simulate' : 'Simulate activity'}
              </button>
            </div>
          </div>
        </div>

        {simulateToast && (
          <div
            className="mb-4 flex items-center justify-between gap-4 px-4 py-3 rounded-lg border animate-[siem-fade-in-up_0.25s_ease-out]"
            style={{
              background: 'var(--bg-tertiary)',
              borderColor: 'var(--siem-primary)',
              boxShadow: '0 0 20px var(--siem-primary-glow)',
            }}
          >
            <span className="font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
              Detected {simulateToast.count} new alert(s) ({simulateToast.critical} critical)
            </span>
            <div className="flex gap-2">
              <Link
                href="/alerts"
                className="px-3 py-1.5 rounded text-xs font-mono font-medium transition-opacity hover:opacity-90"
                style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}
              >
                Investigate now
              </Link>
              <button
                type="button"
                onClick={() => setSimulateToast(null)}
                className="px-2 py-1 rounded text-xs font-mono"
                style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* 统计卡片 - 可点击跳 Alerts 带筛选 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Link href="/alerts" className="siem-stat-card siem-stat-card-hover p-4 siem-animate-in siem-delay-1">
            <div className="siem-stat-label mb-1">Total Alerts</div>
            <div className="siem-stat-value text-2xl" style={{ color: 'var(--siem-primary)' }}>{stats.totalAlerts}</div>
          </Link>
          <Link href="/alerts?priority=critical" className="siem-stat-card siem-stat-card-hover p-4 siem-animate-in siem-delay-2">
            <div className="siem-stat-label mb-1">Critical</div>
            <div className="siem-stat-value text-2xl" style={{ color: 'var(--siem-critical)' }}>{stats.criticalAlerts}</div>
          </Link>
          <Link href="/alerts?status=new" className="siem-stat-card siem-stat-card-hover p-4 siem-animate-in siem-delay-3">
            <div className="siem-stat-label mb-1">New</div>
            <div className="siem-stat-value text-2xl" style={{ color: 'var(--siem-warning)' }}>{stats.newAlerts}</div>
          </Link>
          <Link href="/alerts?status=resolved" className="siem-stat-card siem-stat-card-hover p-4 siem-animate-in siem-delay-4">
            <div className="siem-stat-label mb-1">Avg Resolution (min)</div>
            <div className="siem-stat-value text-2xl" style={{ color: 'var(--siem-success)' }}>{stats.avgResolutionTime}</div>
          </Link>
        </div>

        {/* 饼图 + 趋势图 - 入场动画 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="siem-card siem-card-hover p-4 siem-animate-in siem-delay-2">
            <div className="siem-card-title">Alert by Priority</div>
            <div className="relative h-64 overflow-visible">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 24, right: 24, bottom: 24, left: 24 }}>
                  <Pie
                    data={priorityPieData.length ? priorityPieData : [{ name: 'N/A', value: 1 }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    stroke="#0f172a"
                    strokeWidth={2}
                    onClick={handlePiePriorityClick}
                    style={{ cursor: 'pointer' }}
                  >
                    {(priorityPieData.length ? priorityPieData : [{ name: 'N/A', value: 1 }]).map((_, i) => (
                      <Cell key={i} fill={PRIORITY_COLORS[i % 4]?.color ?? '#0ea5e9'} />
                    ))}
                  </Pie>
                  <Tooltip content={<PieTooltipContent />} wrapperStyle={{ zIndex: 10 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{value}</span>} iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
              {priorityPieData.length > 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="grid place-items-center place-content-center w-[72px] h-[72px] rounded-full" style={{ background: 'rgba(15,23,42,0.7)', border: '1px solid rgba(14,165,233,0.4)', boxShadow: 'inset 0 0 20px rgba(14,165,233,0.15)' }}>
                    <div className="flex flex-col items-center justify-center gap-0 leading-none">
                      <span className="text-xl font-bold font-mono leading-none" style={{ color: 'var(--text-primary)', textShadow: '0 0 12px rgba(14,165,233,0.5)' }}>
                        {priorityPieData.reduce((s, d) => s + (d.value as number), 0)}
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-wider leading-none" style={{ color: 'var(--text-muted)' }}>Total</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="siem-card siem-card-hover p-4 siem-animate-in siem-delay-3 overflow-visible">
            <div className="siem-card-title">Alert by Status</div>
            <div className="flex flex-row gap-4 overflow-visible items-stretch">
              {/* ChartBox: 固定正方形，aspect-ratio 1:1，自适应容器；flex 居中，Pie 100% 填充 */}
              <div
                className="flex-[0_0_auto] min-w-0 relative flex items-center justify-center overflow-visible"
                style={{ width: 'min(45%, 280px)', aspectRatio: '1 / 1' }}
              >
                <div className="absolute inset-0 w-full h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart margin={0}>
                      <Pie
                        data={statusPieDataForChart}
                        cx="50%"
                        cy="50%"
                        innerRadius="60%"
                        outerRadius="85%"
                        paddingAngle={2}
                        dataKey="value"
                        stroke="#0f172a"
                        strokeWidth={2}
                        onClick={handlePieStatusClick}
                        style={{ cursor: 'pointer' }}
                        isAnimationActive={true}
                      >
                        {statusPieDataForChart.map((entry) => (
                          <Cell key={entry.name} fill={(entry as { fill?: string }).fill ?? STATUS_COLORS[entry.name] ?? '#64748b'} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={<StatusPieTooltipContent total={statusTotal} />}
                        wrapperStyle={{ zIndex: 10 }}
                        cursor={{ fill: 'rgba(15,23,42,0.6)', stroke: 'rgba(34,197,94,0.4)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden>
                  <div
                    className="rounded-full grid place-items-center place-content-center flex flex-col gap-0 leading-none"
                    style={{
                      width: '28%',
                      height: '28%',
                      minWidth: 48,
                      minHeight: 48,
                      background: 'rgba(15,23,42,0.85)',
                      border: '1px solid rgba(34,197,94,0.4)',
                      boxShadow: 'inset 0 0 20px rgba(34,197,94,0.15)',
                    }}
                  >
                    <span className="text-xl font-bold font-mono leading-none" style={{ color: 'var(--text-primary)', textShadow: '0 0 12px rgba(34,197,94,0.5)' }}>
                      {statusTotal}
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-wider leading-none" style={{ color: 'var(--text-muted)' }}>Total</span>
                  </div>
                </div>
              </div>
              {/* LegendBox: 纵向列表，不影响 ChartBox 尺寸 */}
              <div className="flex-1 min-w-0 flex flex-col overflow-auto siem-scrollbar self-stretch">
                {statusLegendList.map((item) => (
                  <button
                    type="button"
                    key={item.name}
                    onClick={() => handlePieStatusClick({ name: item.name })}
                    className="flex items-center gap-2 py-1.5 px-2 rounded text-left w-full hover:opacity-90 transition-opacity shrink-0"
                    style={{ background: 'transparent', color: 'var(--text-primary)', border: 'none', cursor: 'pointer' }}
                  >
                    <span className="shrink-0 w-3 h-3 rounded-full" style={{ background: item.fill }} aria-hidden />
                    <span className="font-mono text-sm truncate" style={{ color: 'var(--text-primary)' }} title={item.name}>
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono text-sm font-semibold ml-auto" style={{ color: 'var(--text-secondary)' }}>
                      {item.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="siem-card siem-card-hover p-4 siem-animate-in siem-delay-4">
            <div className="siem-card-title">Alerts Trend (Last 12h)</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData.length ? trendData : [{ time: '-', alerts: 0 }]}>
                  <defs>
                    <linearGradient id="alertsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--siem-primary)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--siem-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    content={<AreaTooltipContent />}
                    wrapperStyle={{ zIndex: 10 }}
                    cursor={{ fill: 'rgba(241,245,249,0.12)', stroke: 'rgba(14,165,233,0.6)', strokeWidth: 1 }}
                  />
                  <Area type="monotone" dataKey="alerts" stroke="var(--siem-primary)" fill="url(#alertsGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 工单统计 + 我的任务 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="siem-card siem-card-hover p-4">
            <div className="siem-card-title">Tickets Overview</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Open', value: stats.openTickets, color: 'var(--siem-warning)' },
                { label: 'In Progress', value: stats.inProgressTickets, color: 'var(--siem-primary)' },
                { label: 'Resolved', value: stats.resolvedTickets, color: 'var(--siem-success)' },
                { label: 'SLA Breached', value: stats.slaBreached, color: 'var(--siem-danger)' },
              ].map((s, i) => (
                <div key={i} className="p-3 rounded" style={{ background: 'var(--bg-tertiary)' }}>
                  <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>{s.label}</div>
                  <div className="text-xl font-bold font-mono" style={{ color: s.color }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 siem-card siem-card-hover p-4">
            <div className="siem-card-title flex items-center justify-between">
              <span>My Tasks</span>
              {totalTasks > 0 && (
                <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                  {doneCount}/{totalTasks} done
                </span>
              )}
            </div>
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                className="siem-input flex-1"
                placeholder="Add a task..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addTask()}
              />
              <button
                type="button"
                onClick={addTask}
                className="px-4 py-2 rounded font-mono text-sm font-medium transition-all"
                style={{
                  background: 'var(--siem-primary)',
                  color: 'var(--bg-primary)',
                  border: '1px solid var(--siem-primary)',
                }}
              >
                Add
              </button>
            </div>
            <ul className="space-y-2 max-h-48 overflow-auto siem-scrollbar">
              {tasks.length === 0 ? (
                <li className="text-sm font-mono py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  No tasks. Add one above.
                </li>
              ) : (
                tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 p-2 rounded group"
                    style={{ background: 'var(--bg-tertiary)' }}
                  >
                    <label className="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => toggleTask(task.id)}
                        className="w-4 h-4 rounded border-2 cursor-pointer"
                        style={{
                          accentColor: 'var(--siem-success)',
                          borderColor: 'var(--border-primary)',
                        }}
                      />
                      <span
                        className="font-mono text-sm truncate"
                        style={{
                          color: 'var(--text-primary)',
                          textDecoration: task.done ? 'line-through' : 'none',
                          opacity: task.done ? 0.7 : 1,
                        }}
                      >
                        {task.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removeTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 px-2 py-1 text-xs font-mono rounded transition-opacity"
                      style={{ color: 'var(--siem-danger)', background: 'rgba(255,0,68,0.15)' }}
                    >
                      Delete
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        {/* 风险资产 + 威胁行为者 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="siem-card siem-card-hover p-4">
            <div className="siem-card-title">Top Attacked Assets</div>
            <div className="space-y-2">
              {stats.topAttackedAssets.map((asset, idx) => (
                <Link
                  key={idx}
                  href={`/alerts?asset=${encodeURIComponent(asset.assetName)}`}
                  title="View related alerts"
                  className="flex items-center justify-between p-3 rounded block transition-opacity hover:opacity-90 hover:ring-1 hover:ring-[var(--siem-primary)]"
                  style={{ background: 'var(--bg-tertiary)' }}
                >
                  <span className="font-mono text-sm" style={{ color: 'var(--text-primary)' }}>
                    {asset.assetName}
                  </span>
                  <span
                    className="text-xs font-mono px-2 py-0.5 rounded"
                    style={{
                      color: asset.riskScore > 70 ? 'var(--siem-critical)' : asset.riskScore > 50 ? 'var(--siem-warning)' : 'var(--siem-primary)',
                      background: 'rgba(0,0,0,0.3)',
                    }}
                  >
                    RISK {asset.riskScore}
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div className="siem-card siem-card-hover p-4">
            <div className="siem-card-title">Active Threat Actors</div>
            <div className="space-y-2">
              {stats.topThreatActors.map((actor, idx) => (
                <Link
                  key={idx}
                  href={`/alerts?search=${encodeURIComponent(actor.name)}`}
                  title="View related alerts"
                  className="p-3 rounded block transition-opacity hover:opacity-90 hover:ring-1 hover:ring-[var(--siem-primary)]"
                  style={{ background: 'var(--bg-tertiary)' }}
                >
                  <div className="font-mono text-sm font-medium" style={{ color: 'var(--siem-primary)' }}>
                    {actor.name}
                  </div>
                  <div className="text-xs font-mono mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {actor.origin} · {actor.attackCount} attacks
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>

      <div className="scrolling-indicator" />
    </div>
  );
}
