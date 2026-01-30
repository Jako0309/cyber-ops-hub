'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import type { Alert, AlertStatus, LogEntry } from '../../src/lib/siemTypes';

const ACTOR_HEADER = 'SOC ANALYST';

type TabId = 'overview' | 'evidence' | 'actions';

export default function AlertDetailDrawer({
  alertId,
  initialAlert,
  onClose,
  onAlertUpdated,
}: {
  alertId: string | null;
  /** 列表传入的告警对象，用于立即展示；API 失败时也保留显示 */
  initialAlert?: Alert | null;
  onClose: () => void;
  onAlertUpdated?: (alert: Alert) => void;
}) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const [tab, setTab] = useState<TabId>('overview');
  const [relatedLogs, setRelatedLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const fetchAlert = useCallback(async (id: string, fallback: Alert | null) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/mock/alerts/${id}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAlert(data);
      } else {
        setAlert(fallback?.id === id ? fallback : null);
      }
    } catch {
      setAlert(fallback?.id === id ? fallback : null);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRelatedLogs = useCallback(async (a: Alert) => {
    try {
      const start = new Date(a.firstSeen);
      start.setHours(0, 0, 0, 0);
      const end = new Date(a.lastSeen);
      end.setDate(end.getDate() + 1);
      const params = new URLSearchParams({
        sourceIp: a.sourceIp || '',
        start: start.toISOString(),
        end: end.toISOString(),
        limit: '30',
      });
      if (a.affectedAssets?.[0]) params.set('asset', a.affectedAssets[0]);
      const res = await fetch(`/api/mock/related-logs?${params}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setRelatedLogs(data.list || []);
      }
    } catch {
      setRelatedLogs([]);
    }
  }, []);

  useEffect(() => {
    if (!alertId) {
      setAlert(null);
      setRelatedLogs([]);
      setTab('overview');
      return;
    }
    const fallback = initialAlert?.id === alertId ? initialAlert : null;
    setAlert(fallback);
    fetchAlert(alertId, fallback);
  }, [alertId, initialAlert, fetchAlert]);

  useEffect(() => {
    if (alert) fetchRelatedLogs(alert);
  }, [alert?.id, fetchRelatedLogs]);

  const updateStatus = async (status: AlertStatus) => {
    if (!alertId) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/mock/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Id': ACTOR_HEADER },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        setAlert(data);
        onAlertUpdated?.(data);
      }
    } finally {
      setUpdating(false);
    }
  };

  const updateAssign = async (assignedTo: string) => {
    if (!alertId) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/mock/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Id': ACTOR_HEADER },
        body: JSON.stringify({ assignedTo: assignedTo || undefined }),
      });
      if (res.ok) {
        const data = await res.json();
        setAlert(data);
        onAlertUpdated?.(data);
      }
    } finally {
      setUpdating(false);
    }
  };

  const logsQuery = alert
    ? `?search=${encodeURIComponent(alert.sourceIp)}&start=${encodeURIComponent(alert.firstSeen)}&end=${encodeURIComponent(alert.lastSeen)}`
    : '';

  const auditTrail = (alert?.timeline || []).slice(-5).reverse();

  if (!alertId) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50"
        aria-hidden
        onClick={onClose}
      />
      <div
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-xl flex flex-col shadow-2xl"
        style={{
          background: 'var(--bg-secondary)',
          borderLeft: '1px solid var(--border-primary)',
        }}
      >
        <div className="p-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-secondary)' }}>
          <h2 className="siem-card-title mb-0">Alert Detail</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded text-sm font-mono"
            style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
          >
            Close
          </button>
        </div>
        {loading && !alert ? (
          <div className="flex-1 flex items-center justify-center p-8" style={{ color: 'var(--text-muted)' }}>
            Loading...
          </div>
        ) : !alert ? (
          <div className="flex-1 flex items-center justify-center p-8" style={{ color: 'var(--text-muted)' }}>
            Not found
          </div>
        ) : (
          <>
            <div className="flex border-b" style={{ borderColor: 'var(--border-secondary)' }}>
              {(['overview', 'evidence', 'actions'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className="px-4 py-3 text-sm font-medium capitalize"
                  style={{
                    color: tab === t ? 'var(--siem-primary)' : 'var(--text-secondary)',
                    borderBottom: tab === t ? '2px solid var(--siem-primary)' : '2px solid transparent',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-auto p-4 siem-scrollbar">
              {tab === 'overview' && (
                <div className="space-y-3 font-mono text-sm">
                  <div><span style={{ color: 'var(--text-muted)' }}>ID</span> <span style={{ color: 'var(--text-primary)' }}>{alert.id}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Priority</span> <span style={{ color: 'var(--text-primary)' }}>{alert.priority}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Status</span> <span style={{ color: 'var(--text-primary)' }}>{alert.status}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Event Type</span> <span style={{ color: 'var(--text-primary)' }}>{alert.eventType}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Tags</span> <span style={{ color: 'var(--text-primary)' }}>{alert.tags?.join(', ') || '-'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Source IP</span> <span style={{ color: 'var(--text-primary)' }}>{alert.sourceIp}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Asset</span> <span style={{ color: 'var(--text-primary)' }}>{alert.affectedAssets?.join(', ') || '-'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Assignee</span> <span style={{ color: 'var(--text-primary)' }}>{alert.assignedTo || 'Unassigned'}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>First Seen</span> <span style={{ color: 'var(--text-primary)' }}>{new Date(alert.firstSeen).toLocaleString('zh-CN')}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Last Seen</span> <span style={{ color: 'var(--text-primary)' }}>{new Date(alert.lastSeen).toLocaleString('zh-CN')}</span></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Rule</span> <span style={{ color: 'var(--text-primary)' }}>{alert.detectionRule}</span></div>
                </div>
              )}
              {tab === 'evidence' && (
                <div className="space-y-2">
                  <Link
                    href={`/logs${logsQuery}`}
                    className="inline-block px-3 py-2 rounded text-sm font-medium mb-3"
                    style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}
                  >
                    Open in Logs with same filters →
                  </Link>
                  <ul className="space-y-2">
                    {relatedLogs.length === 0 ? (
                      <li className="text-sm" style={{ color: 'var(--text-muted)' }}>No related logs (by source IP / asset / time)</li>
                    ) : (
                      relatedLogs.slice(0, 20).map((log) => (
                        <li key={log.id} className="p-2 rounded text-xs" style={{ background: 'var(--bg-tertiary)' }}>
                          <span style={{ color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleString()}</span>
                          <span className="mx-2" style={{ color: 'var(--siem-info)' }}>{log.level}</span>
                          <span style={{ color: 'var(--text-primary)' }}>{log.message}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
              {tab === 'actions' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(['acknowledged', 'assigned', 'in_progress', 'resolved', 'false_positive', 'suppressed'] as AlertStatus[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={updating || alert.status === s}
                        onClick={() => updateStatus(s)}
                        className="px-3 py-1.5 rounded text-xs font-medium disabled:opacity-50"
                        style={{
                          background: alert.status === s ? 'var(--siem-primary)' : 'var(--bg-tertiary)',
                          color: alert.status === s ? 'var(--bg-primary)' : 'var(--text-primary)',
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="block text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>Assign to</label>
                    <select
                      value={alert.assignedTo || ''}
                      onChange={(e) => updateAssign(e.target.value)}
                      disabled={updating}
                      className="w-full px-3 py-2 rounded text-sm"
                      style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
                    >
                      <option value="">Unassigned</option>
                      <option value="Alice">Alice</option>
                      <option value="Bob">Bob</option>
                      <option value="SOC ANALYST">SOC ANALYST</option>
                    </select>
                  </div>
                  <div>
                    <div className="text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Audit trail (last 5)</div>
                    <ul className="space-y-1 text-xs font-mono">
                      {auditTrail.map((ev) => (
                        <li key={ev.id} style={{ color: 'var(--text-muted)' }}>
                          {new Date(ev.timestamp).toLocaleString()} · {ev.actor} · {ev.action} · {ev.details}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
