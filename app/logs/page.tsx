'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { LogEntry } from '../../src/lib/siemTypes';
import { siemLogEntries as fallbackLogs } from '../../src/lib/siemMockData';

const levelColor: Record<string, string> = {
  critical: 'var(--priority-critical)',
  error: 'var(--siem-danger)',
  warning: 'var(--siem-warning)',
  info: 'var(--siem-primary)',
  debug: 'var(--text-muted)',
};

const LEVEL_OPTIONS = ['all', 'critical', 'error', 'warning', 'info', 'debug'];
const SORT_OPTIONS = [
  { value: 'time', label: 'Time' },
  { value: 'level', label: 'Level' },
  { value: 'source', label: 'Source' },
];

type TimePreset = '15m' | '1h' | '12h' | 'custom';

function getTimeRange(preset: TimePreset, customStart?: string, customEnd?: string): { start: string; end: string } {
  const end = new Date();
  let start = new Date();
  if (preset === '15m') start.setMinutes(start.getMinutes() - 15);
  else if (preset === '1h') start.setHours(start.getHours() - 1);
  else if (preset === '12h') start.setHours(start.getHours() - 12);
  else if (preset === 'custom' && customStart && customEnd) {
    return { start: customStart, end: customEnd };
  }
  return { start: start.toISOString(), end: end.toISOString() };
}

export default function LogsPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [timePreset, setTimePreset] = useState<TimePreset>('12h');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [sort, setSort] = useState<'time' | 'level' | 'source'>('time');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [detailLog, setDetailLog] = useState<LogEntry | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const limit = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const range = getTimeRange(timePreset, customStart, customEnd);
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (levelFilter !== 'all') params.set('level', levelFilter);
      params.set('start', range.start);
      params.set('end', range.end);
      params.set('sort', sort);
      params.set('order', order);
      params.set('page', String(page));
      params.set('limit', String(limit));
      const res = await fetch(`/api/mock/logs?${params}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const list = data.list || [];
        if (list.length > 0) {
          setLogs(list);
          setTotal(data.total ?? list.length);
        } else {
          setLogs(fallbackLogs.slice(0, limit));
          setTotal(fallbackLogs.length);
        }
      } else {
        setLogs(fallbackLogs.slice(0, limit));
        setTotal(fallbackLogs.length);
      }
    } catch {
      setLogs(fallbackLogs.slice(0, limit));
      setTotal(fallbackLogs.length);
    } finally {
      setLoading(false);
    }
  }, [search, levelFilter, timePreset, customStart, customEnd, sort, order, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const copyLogJson = () => {
    if (!detailLog) return;
    const text = JSON.stringify(detailLog, null, 2);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const createAlertFromLog = async (log: LogEntry) => {
    try {
      const res = await fetch('/api/mock/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
        body: JSON.stringify({
          logId: log.id,
          title: `Alert from log: ${log.message.slice(0, 60)}`,
          message: log.message,
          source: log.source,
          timestamp: log.timestamp,
          level: log.level,
          sourceIp: log.fields?.src_ip,
          fields: log.fields,
        }),
      });
      if (res.ok) {
        const alert = await res.json();
        setDetailLog(null);
        router.push(`/alerts?highlight=${encodeURIComponent(alert.id)}`);
      }
    } catch {
      // ignore
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="siem-page min-h-screen pt-20 px-6 pb-8" style={{ background: 'var(--bg-primary)' }}>
      <div className="siem-scanlines" aria-hidden />
      <div className="siem-grid-bg" aria-hidden />
      <div className="siem-glow-bg" aria-hidden />

      <div className="relative z-10">
        <h1 className="siem-display-title mb-4">Logs</h1>

        <div className="siem-card siem-card-hover mb-6 p-4" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-primary)' }}>
          <div className="siem-card-title mb-3">Filters</div>
          <div className="flex flex-wrap gap-3 items-center">
            <input
              type="text"
              placeholder="Search message / source / ip / asset..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded text-sm font-mono"
              style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
            />
            <select
              value={timePreset}
              onChange={(e) => setTimePreset(e.target.value as TimePreset)}
              className="px-3 py-2 rounded text-sm font-mono"
              style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
            >
              <option value="15m">Last 15m</option>
              <option value="1h">Last 1h</option>
              <option value="12h">Last 12h</option>
              <option value="custom">Custom</option>
            </select>
            {timePreset === 'custom' && (
              <>
                <input type="datetime-local" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-3 py-2 rounded text-sm font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }} />
                <input type="datetime-local" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-3 py-2 rounded text-sm font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }} />
              </>
            )}
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="px-3 py-2 rounded text-sm font-mono"
              style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
            >
              {LEVEL_OPTIONS.map((l) => (
                <option key={l} value={l}>{l === 'all' ? 'All levels' : l}</option>
              ))}
            </select>
            <select
              value={`${sort}-${order}`}
              onChange={(e) => {
                const v = e.target.value;
                setSort(v.split('-')[0] as 'time' | 'level' | 'source');
                setOrder(v.split('-')[1] as 'asc' | 'desc');
              }}
              className="px-3 py-2 rounded text-sm font-mono"
              style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
            >
              <option value="time-desc">Time ↓</option>
              <option value="time-asc">Time ↑</option>
              <option value="level-desc">Level ↓</option>
              <option value="level-asc">Level ↑</option>
              <option value="source-desc">Source ↓</option>
              <option value="source-asc">Source ↑</option>
            </select>
          </div>
          <div className="mt-2 text-sm font-mono" style={{ color: 'var(--text-muted)' }}>Result count: {total}</div>
        </div>

        <div className="siem-panel siem-card-hover siem-scrollbar overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)', background: 'var(--bg-secondary)', borderColor: 'var(--border-primary)' }}>
          <table className="w-full text-left font-mono text-sm">
            <thead>
              <tr className="siem-section-label" style={{ borderBottom: '1px solid var(--border-primary)' }}>
                <th className="p-3 w-28" style={{ color: 'var(--text-secondary)' }}>Time</th>
                <th className="p-3 w-24" style={{ color: 'var(--text-secondary)' }}>Level</th>
                <th className="p-3 w-28" style={{ color: 'var(--text-secondary)' }}>Source</th>
                <th className="p-3" style={{ color: 'var(--text-secondary)' }}>Message</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="p-6 text-center" style={{ color: 'var(--text-muted)' }}>Loading...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={4} className="p-6 text-center" style={{ color: 'var(--text-muted)' }}>No logs</td></tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setDetailLog(log)}
                    className="hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                    style={{ borderBottom: '1px solid var(--border-secondary)' }}
                  >
                    <td className="p-3" style={{ color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="p-3 font-semibold" style={{ color: levelColor[log.level] ?? 'var(--text-primary)' }}>{log.level}</td>
                    <td className="p-3" style={{ color: 'var(--siem-info)' }}>{log.source}</td>
                    <td className="p-3" style={{ color: 'var(--text-primary)' }}>{log.message}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="px-3 py-1.5 rounded text-sm font-mono disabled:opacity-50" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Prev</button>
            <span className="px-3 py-1.5 text-sm font-mono" style={{ color: 'var(--text-muted)' }}>{page} / {totalPages}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1.5 rounded text-sm font-mono disabled:opacity-50" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Next</button>
          </div>
        )}
      </div>

      {detailLog && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50" aria-hidden onClick={() => setDetailLog(null)} />
          <div className="fixed inset-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-2xl z-50 rounded-lg overflow-hidden flex flex-col max-h-[90vh]" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-primary)' }}>
            <div className="p-4 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-secondary)' }}>
              <h3 className="siem-card-title mb-0">Log detail</h3>
              <div className="flex gap-2">
                <button type="button" onClick={copyLogJson} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>{copied ? 'Copied' : 'Copy JSON'}</button>
                <button type="button" onClick={() => createAlertFromLog(detailLog)} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--siem-warning)', color: '#000' }}>Create Alert from this log</button>
                <button type="button" onClick={() => setDetailLog(null)} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Close</button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs font-mono siem-scrollbar whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
              {JSON.stringify(detailLog, null, 2)}
            </pre>
          </div>
        </>
      )}

      <div className="scrolling-indicator" />
    </div>
  );
}
