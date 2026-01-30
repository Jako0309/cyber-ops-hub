'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Alert, AlertPriority, AlertStatus, EventType } from '../../src/lib/siemTypes';
import { siemAlerts as fallbackAlerts } from '../../src/lib/siemMockData';
import 'tdesign-react/dist/tdesign.css';
import { Input, Select, Checkbox } from 'tdesign-react';
import { SearchIcon, TimeIcon, UserIcon, InfoCircleIcon } from 'tdesign-icons-react';
import AlertDetailDrawer from '../components/AlertDetailDrawer';
import GuidedTriageModal from '../components/GuidedTriageModal';
import { useCopilot } from '../contexts/CopilotContext';
import { useToast } from '../contexts/ToastContext';

function AlertsPageFallback() {
  return (
    <div className="siem-page min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
      <div className="siem-scanlines" aria-hidden />
      <div className="siem-grid-bg" aria-hidden />
      <div className="relative z-10 font-mono text-sm" style={{ color: 'var(--text-muted)' }}>Loading...</div>
    </div>
  );
}

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'All Priorities' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Status' },
  { value: 'new', label: 'New' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'false_positive', label: 'False Positive' },
  { value: 'suppressed', label: 'Suppressed' },
];

const EVENT_TYPE_OPTIONS = [
  { value: 'all', label: 'All Event Types' },
  { value: 'malware', label: 'Malware' },
  { value: 'phishing', label: 'Phishing' },
  { value: 'ddos', label: 'DDoS' },
  { value: 'brute_force', label: 'Brute Force' },
  { value: 'lateral_move', label: 'Lateral Movement' },
  { value: 'data_exfil', label: 'Data Exfiltration' },
  { value: 'privilege_esc', label: 'Privilege Escalation' },
  { value: 'suspicious', label: 'Suspicious Activity' },
  { value: 'policy_violation', label: 'Policy Violation' },
];

const ASSIGN_OPTIONS = ['SOC ANALYST', 'Alice', 'Bob'];

function AlertsPageContent() {
  const searchParams = useSearchParams();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerAlertId, setDrawerAlertId] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<AlertPriority | 'all'>(
    (searchParams.get('priority') as AlertPriority) || 'all'
  );
  const [statusFilter, setStatusFilter] = useState<AlertStatus | 'all'>(
    (searchParams.get('status') as AlertStatus) || 'all'
  );
  const [eventTypeFilter, setEventTypeFilter] = useState<EventType | 'all'>(
    (searchParams.get('eventType') as EventType) || 'all'
  );
  const [assetFilter, setAssetFilter] = useState(searchParams.get('asset') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [priorityCounts, setPriorityCounts] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [guidedTriageOpen, setGuidedTriageOpen] = useState(false);
  const { setSelectedAlert, openCopilot } = useCopilot();
  const { showToast } = useToast();

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/mock/stats', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setPriorityCounts({
          critical: data.criticalAlerts ?? 0,
          high: data.highAlerts ?? 0,
          medium: data.mediumAlerts ?? 0,
          low: data.lowAlerts ?? 0,
        });
      } else {
        const a = fallbackAlerts;
        setPriorityCounts({
          critical: a.filter((x) => x.priority === 'critical').length,
          high: a.filter((x) => x.priority === 'high').length,
          medium: a.filter((x) => x.priority === 'medium').length,
          low: a.filter((x) => x.priority === 'low').length,
        });
      }
    } catch {
      const a = fallbackAlerts;
      setPriorityCounts({
        critical: a.filter((x) => x.priority === 'critical').length,
        high: a.filter((x) => x.priority === 'high').length,
        medium: a.filter((x) => x.priority === 'medium').length,
        low: a.filter((x) => x.priority === 'low').length,
      });
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const updateUrl = useCallback(
    (updates: { priority?: string; status?: string; eventType?: string; asset?: string; search?: string }) => {
      const p = new URLSearchParams(searchParams.toString());
      if (updates.priority !== undefined) updates.priority ? p.set('priority', updates.priority) : p.delete('priority');
      if (updates.status !== undefined) updates.status ? p.set('status', updates.status) : p.delete('status');
      if (updates.eventType !== undefined) updates.eventType ? p.set('eventType', updates.eventType) : p.delete('eventType');
      if (updates.asset !== undefined) updates.asset ? p.set('asset', updates.asset) : p.delete('asset');
      if (updates.search !== undefined) updates.search ? p.set('search', updates.search) : p.delete('search');
      window.history.replaceState(null, '', `${window.location.pathname}${p.toString() ? `?${p.toString()}` : ''}`);
    },
    [searchParams]
  );

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (priorityFilter !== 'all') params.set('priority', priorityFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (eventTypeFilter !== 'all') params.set('eventType', eventTypeFilter);
      if (assetFilter) params.set('asset', assetFilter);
      if (search) params.set('search', search);
      params.set('limit', '50');
      const res = await fetch(`/api/mock/alerts?${params}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const list = data.list || [];
        if (list.length > 0) {
          setAlerts(list);
          setTotal(data.total ?? list.length);
        } else {
          setAlerts(fallbackAlerts.slice(0, 50));
          setTotal(fallbackAlerts.length);
        }
      } else {
        setAlerts(fallbackAlerts.slice(0, 50));
        setTotal(fallbackAlerts.length);
      }
    } catch {
      setAlerts(fallbackAlerts.slice(0, 50));
      setTotal(fallbackAlerts.length);
    } finally {
      setLoading(false);
    }
  }, [priorityFilter, statusFilter, eventTypeFilter, assetFilter, search]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    const highlight = searchParams.get('highlight');
    if (highlight) setDrawerAlertId(highlight);
  }, [searchParams]);

  useEffect(() => {
    const onCopilotAction = () => {
      fetchAlerts();
      fetchStats();
    };
    window.addEventListener('copilotAction', onCopilotAction);
    return () => window.removeEventListener('copilotAction', onCopilotAction);
  }, [fetchAlerts, fetchStats]);

  const copyAlertId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handlePriorityChange = (v: AlertPriority | 'all') => {
    setPriorityFilter(v);
    updateUrl({ priority: v === 'all' ? '' : v });
  };
  const handleStatusChange = (v: AlertStatus | 'all') => {
    setStatusFilter(v);
    updateUrl({ status: v === 'all' ? '' : v });
  };
  const handleEventTypeChange = (v: EventType | 'all') => {
    setEventTypeFilter(v);
    updateUrl({ eventType: v === 'all' ? '' : v });
  };
  const handleSearchChange = (v: string) => {
    setSearch(v);
    updateUrl({ search: v || '' });
  };
  const clearFilters = () => {
    setPriorityFilter('all');
    setStatusFilter('all');
    setEventTypeFilter('all');
    setAssetFilter('');
    setSearch('');
    updateUrl({ priority: '', status: '', eventType: '', asset: '', search: '' });
  };

  const activeChips: { key: string; label: string }[] = [];
  if (priorityFilter !== 'all') activeChips.push({ key: 'priority', label: `Priority: ${priorityFilter}` });
  if (statusFilter !== 'all') activeChips.push({ key: 'status', label: `Status: ${statusFilter}` });
  if (eventTypeFilter !== 'all') activeChips.push({ key: 'eventType', label: `Type: ${eventTypeFilter}` });
  if (assetFilter) activeChips.push({ key: 'asset', label: `Asset: ${assetFilter}` });
  if (search) activeChips.push({ key: 'search', label: `Search: ${search}` });

  const removeChip = (key: string) => {
    if (key === 'priority') { setPriorityFilter('all'); updateUrl({ priority: '' }); }
    if (key === 'status') { setStatusFilter('all'); updateUrl({ status: '' }); }
    if (key === 'eventType') { setEventTypeFilter('all'); updateUrl({ eventType: '' }); }
    if (key === 'asset') { setAssetFilter(''); updateUrl({ asset: '' }); }
    if (key === 'search') { setSearch(''); updateUrl({ search: '' }); }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    const currentIds = new Set(alerts.map((a) => a.id));
    if (selectedIds.size === currentIds.size && currentIds.size > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(currentIds);
    }
  };

  const patchAlert = async (id: string, body: { status?: AlertStatus; assignedTo?: string }, options?: { showToast?: boolean }) => {
    const prev = alerts.find((a) => a.id === id);
    const prevStatus = prev?.status;
    const prevAssignedTo = prev?.assignedTo;
    const res = await fetch(`/api/mock/alerts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const updated = await res.json();
      setAlerts((prevList) => prevList.map((a) => (a.id === id ? updated : a)));
      if (drawerAlertId === id) setDrawerAlertId(null);
      fetchStats();
      if (options?.showToast !== false) {
        const msg = body.status ? `Alert ${body.status}` : body.assignedTo ? `Assigned to ${body.assignedTo}` : 'Updated';
        showToast(msg, () => {
          fetch(`/api/mock/alerts/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
            body: JSON.stringify(body.status != null ? { status: prevStatus } : { assignedTo: prevAssignedTo }),
          }).then(() => {
            fetchAlerts();
            fetchStats();
          });
        });
      }
      return updated;
    }
    return null;
  };

  const setAlertStatus = (id: string, status: Alert['status']) => {
    patchAlert(id, { status });
  };

  const bulkAction = async (status: AlertStatus) => {
    if (selectedIds.size === 0) return;
    for (const id of selectedIds) {
      await patchAlert(id, { status });
    }
    setSelectedIds(new Set());
    fetchAlerts();
    fetchStats();
  };

  const bulkAssign = async (assignedTo: string) => {
    if (selectedIds.size === 0) return;
    for (const id of selectedIds) {
      await patchAlert(id, { assignedTo });
    }
    setSelectedIds(new Set());
    fetchAlerts();
    fetchStats();
  };

  return (
    <div className="siem-page">
      <div className="siem-scanlines" aria-hidden />
      <div className="siem-grid-bg" aria-hidden />
      <div className="siem-glow-bg" aria-hidden />

      <main className={`relative z-10 pt-20 px-6 pb-8 ${openCopilot ? 'pr-[380px]' : ''}`} style={{ minHeight: '100%' }}>
        <h1 className="siem-display-title mb-4">Alerts</h1>
        <div className="siem-section-label mb-3" style={{ color: 'var(--text-secondary)' }}>Overview</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'CRITICAL', value: priorityCounts.critical, color: 'var(--priority-critical)' },
            { label: 'HIGH', value: priorityCounts.high, color: 'var(--priority-high)' },
            { label: 'MEDIUM', value: priorityCounts.medium, color: 'var(--priority-medium)' },
            { label: 'LOW', value: priorityCounts.low, color: 'var(--priority-low)' },
          ].map((s, i) => (
            <div key={i} className="siem-stat-card siem-stat-card-hover p-4">
              <div className="siem-stat-label mb-1">{s.label}</div>
              <div className="siem-stat-value text-2xl" style={{ color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div className="siem-card siem-card-hover mb-6 p-4" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-primary)' }}>
          <div className="siem-card-title mb-3">Filters & Selection</div>
          <div className="flex flex-wrap gap-3 items-center mb-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={selectedIds.size === alerts.length && alerts.length > 0}
                onChange={handleSelectAll}
              />
              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Select All</span>
            </label>
            {selectedIds.size > 0 && (
              <>
                <span className="text-sm font-mono px-2 py-1 rounded" style={{ color: 'var(--text-primary)', background: 'var(--bg-tertiary)' }}>
                  {selectedIds.size} selected
                </span>
                <button type="button" onClick={() => bulkAction('acknowledged')} className="px-3 py-1.5 rounded text-sm font-medium" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Acknowledge</button>
                <button type="button" onClick={() => bulkAction('resolved')} className="px-3 py-1.5 rounded text-sm font-medium" style={{ background: 'var(--siem-success)', color: 'var(--bg-primary)' }}>Resolve</button>
                <button type="button" onClick={() => bulkAction('suppressed')} className="px-3 py-1.5 rounded text-sm font-medium" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}>Suppress</button>
                <button type="button" onClick={() => bulkAction('false_positive')} className="px-3 py-1.5 rounded text-sm font-medium" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}>False Positive</button>
                <select
                  onChange={(e) => { const v = e.target.value; if (v) bulkAssign(v); }}
                  className="px-3 py-1.5 rounded text-sm"
                  style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
                >
                  <option value="">Assign to...</option>
                  {ASSIGN_OPTIONS.map((o) => (
                    <option key={o} value={o}>Assign to {o}</option>
                  ))}
                </select>
              </>
            )}
            <Input
              value={search}
              onChange={handleSearchChange}
              placeholder="Search alerts..."
              prefixIcon={<SearchIcon />}
              className="flex-1 min-w-[200px]"
              style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }}
            />
            <Select value={priorityFilter} onChange={handlePriorityChange} options={PRIORITY_OPTIONS} style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }} />
            <Select value={statusFilter} onChange={handleStatusChange} options={STATUS_OPTIONS} style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }} />
            <Select value={eventTypeFilter} onChange={handleEventTypeChange} options={EVENT_TYPE_OPTIONS} style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)' }} />
            <button type="button" onClick={clearFilters} className="px-3 py-1.5 rounded text-sm font-medium" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', border: '1px solid var(--border-secondary)' }}>Clear filters</button>
            <button type="button" onClick={() => setGuidedTriageOpen(true)} className="px-3 py-1.5 rounded text-sm font-medium transition-opacity hover:opacity-90" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Guided Triage</button>
          </div>
          {activeChips.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Active:</span>
              {activeChips.map((c) => (
                <span
                  key={c.key}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-mono"
                  style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
                >
                  {c.label}
                  <button type="button" onClick={() => removeChip(c.key)} className="hover:opacity-80" style={{ color: 'var(--text-muted)' }}>×</button>
                </span>
              ))}
            </div>
          )}
          <div className="mt-2 text-sm font-mono" style={{ color: 'var(--text-muted)' }}>Result count: {total}</div>
        </div>

        {loading ? (
          <div className="py-12 text-center font-mono" style={{ color: 'var(--text-muted)' }}>Loading...</div>
        ) : alerts.length === 0 ? (
          <div className="siem-card siem-card-hover text-center py-12">
            <InfoCircleIcon size="48px" className="mb-4" style={{ color: 'var(--text-muted)' }} />
            <div className="text-lg font-bold mb-2 siem-value-large">No Alerts Found</div>
            <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Try adjusting your filters</div>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`siem-card siem-card-hover alert-card priority-${alert.priority} p-4 mb-3 transition-all duration-200 cursor-pointer ${drawerAlertId === alert.id ? 'ring-2 ring-[var(--siem-primary)]' : ''}`}
                onClick={() => setDrawerAlertId(alert.id)}
                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-primary)' }}
              >
                <div className="flex gap-4 flex-wrap">
                  <div className="flex items-start gap-2">
                    <label className="flex items-center gap-2 cursor-pointer shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selectedIds.has(alert.id)} onChange={() => handleToggleSelect(alert.id)} />
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Select</span>
                    </label>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded text-xs font-bold uppercase" style={{ background: alert.priority === 'critical' ? 'var(--priority-critical)' : alert.priority === 'high' ? 'var(--priority-high)' : alert.priority === 'medium' ? 'var(--priority-medium)' : 'var(--priority-low)', color: '#fff' }}>{alert.priority}</span>
                        <span className="px-2 py-0.5 rounded text-xs font-semibold" style={{ background: alert.status === 'resolved' ? 'var(--siem-success)' : alert.status === 'acknowledged' ? 'var(--siem-primary)' : 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}>{alert.status}</span>
                        <h3 className="font-bold text-lg siem-value-large">{alert.title}</h3>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedAlert(alert); }} className="px-2 py-1 rounded text-xs font-mono shrink-0 transition-opacity hover:opacity-90" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Investigate</button>
                      </div>
                      <button type="button" onClick={(e) => copyAlertId(alert.id, e)} className="shrink-0 px-2 py-1 rounded text-xs font-mono" style={{ color: copiedId === alert.id ? 'var(--siem-success)' : 'var(--text-primary)', background: copiedId === alert.id ? 'rgba(34,197,94,0.2)' : 'var(--bg-tertiary)', border: '1px solid var(--border-primary)' }} title="Copy Alert ID">{copiedId === alert.id ? 'Copied' : alert.id}</button>
                    </div>
                    <p className="text-sm mb-3" style={{ color: 'var(--text-primary)' }}>{alert.description}</p>
                    <div className="flex items-center flex-wrap gap-2 mb-2">
                      <span className="px-2 py-1 rounded text-xs font-semibold" style={{ background: 'var(--siem-info)', color: '#fff' }}>{alert.eventType}</span>
                      <span className="px-2 py-1 rounded text-xs font-semibold" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}>{alert.source}</span>
                      <span className="px-2 py-1 rounded text-xs font-mono" style={{ background: 'var(--siem-warning)', color: '#000' }}>IOCs: {alert.iocs.length}</span>
                    </div>
                    <div className="flex items-center flex-wrap gap-4 text-sm mb-3" style={{ color: 'var(--text-primary)' }}>
                      <span className="font-mono"><TimeIcon className="mr-1 inline" />{new Date(alert.firstSeen).toLocaleString('zh-CN')}</span>
                      <span className="font-mono"><UserIcon className="mr-1 inline" />{alert.assignedTo || 'Unassigned'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-secondary)' }} onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => setAlertStatus(alert.id, 'acknowledged')} className="px-3 py-1.5 rounded text-xs font-medium hover:opacity-90" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Mark Acknowledged</button>
                      <button type="button" onClick={() => setAlertStatus(alert.id, 'resolved')} className="px-3 py-1.5 rounded text-xs font-medium hover:opacity-90" style={{ background: 'var(--siem-success)', color: 'var(--bg-primary)' }}>Mark Resolved</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <AlertDetailDrawer
        alertId={drawerAlertId}
        initialAlert={drawerAlertId ? alerts.find((a) => a.id === drawerAlertId) ?? null : null}
        onClose={() => setDrawerAlertId(null)}
        onAlertUpdated={() => fetchAlerts()}
      />

      <GuidedTriageModal
        open={guidedTriageOpen}
        onClose={() => setGuidedTriageOpen(false)}
        initialAlertId={drawerAlertId}
        alerts={alerts}
        onAction={() => { fetchAlerts(); fetchStats(); }}
      />

      <div className="scrolling-indicator" />
    </div>
  );
}

export default function AlertsPage() {
  return (
    <Suspense fallback={<AlertsPageFallback />}>
      <AlertsPageContent />
    </Suspense>
  );
}
