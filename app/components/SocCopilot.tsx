'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Alert, AlertStatus } from '../../src/lib/siemTypes';
import type { CopilotAlert } from '../contexts/CopilotContext';

type CopilotContent = {
  explain: string;
  evidence: { label: string; logsCount?: number; href: string }[];
  actions: { label: string; priority: string; risk: string; confidence: string; action: string }[];
  why: { rule: string; timeRange: string; similarCount: string };
};

function buildCopilotContent(alert: Alert, relatedLogsCount: number, seed: number): CopilotContent {
  const priorityLabels: Record<string, string> = {
    critical: 'High',
    high: 'Medium',
    medium: 'Low',
    low: 'Low',
  };
  const eventTemplates: Record<string, string> = {
    malware: 'Malware-related activity',
    phishing: 'Phishing or credential harvesting',
    ddos: 'DDoS or volumetric attack',
    brute_force: 'Brute force or credential stuffing',
    lateral_move: 'Lateral movement or pivoting',
    data_exfil: 'Data exfiltration attempt',
    privilege_esc: 'Privilege escalation',
    suspicious: 'Suspicious behavior',
    policy_violation: 'Policy violation',
  };
  const explainTemplates = [
    `This is a **${alert.priority}** priority alert from **${alert.source}**. ${eventTemplates[alert.eventType] ?? alert.eventType} detected. Source IP **${alert.sourceIp}** first seen at ${new Date(alert.firstSeen).toLocaleString('zh-CN')}. ${alert.affectedAssets?.length ? `Affected assets: ${alert.affectedAssets.join(', ')}.` : ''}`,
    `Rule **${alert.detectionRule}** triggered with confidence **${alert.confidence}%**. Status: **${alert.status}**. ${alert.assignedTo ? `Currently assigned to ${alert.assignedTo}.` : 'Unassigned.'} Recommend reviewing related logs and deciding disposition.`,
  ];
  const evidence = [
    { label: `Source IP ${alert.sourceIp} in time range`, logsCount: relatedLogsCount, href: `/logs?search=${encodeURIComponent(alert.sourceIp)}&start=${encodeURIComponent(alert.firstSeen)}&end=${encodeURIComponent(alert.lastSeen)}` },
    { label: `Related logs: ${relatedLogsCount} entries`, href: `/logs?search=${encodeURIComponent(alert.sourceIp)}&start=${encodeURIComponent(alert.firstSeen)}&end=${encodeURIComponent(alert.lastSeen)}` },
    { label: alert.affectedAssets?.[0] ? `Asset ${alert.affectedAssets[0]}` : `Destination ${alert.destIp}`, href: `/logs?search=${encodeURIComponent(alert.affectedAssets?.[0] || alert.destIp)}&start=${encodeURIComponent(alert.firstSeen)}&end=${encodeURIComponent(alert.lastSeen)}` },
  ];
  const actionTemplates = [
    { label: 'Acknowledge', action: 'acknowledged', priority: 'P1', risk: 'Low', confidence: 'High' },
    { label: 'Open logs', action: 'open_logs', priority: 'P2', risk: 'None', confidence: 'High' },
    { label: 'Assign to me', action: 'assign', priority: 'P2', risk: 'Low', confidence: 'Medium' },
    { label: 'Suppress', action: 'suppressed', priority: 'P3', risk: 'Medium', confidence: 'Medium' },
    { label: 'Mark False Positive', action: 'false_positive', priority: 'P3', risk: 'High', confidence: 'Low' },
  ];
  const idx = seed % actionTemplates.length;
  const actions = [actionTemplates[idx], actionTemplates[(idx + 2) % actionTemplates.length], actionTemplates[(idx + 4) % actionTemplates.length]];
  const why = {
    rule: alert.detectionRule,
    timeRange: `${new Date(alert.firstSeen).toLocaleString('zh-CN')} – ${new Date(alert.lastSeen).toLocaleString('zh-CN')}`,
    similarCount: `${relatedLogsCount} related log entries in same window`,
  };
  return {
    explain: explainTemplates[seed % 2],
    evidence,
    actions,
    why,
  };
}

export default function SocCopilot({
  selectedAlertId,
  initialAlert,
  open: openPanel = true,
  onClose,
  onAction,
}: {
  selectedAlertId: string | null;
  initialAlert?: CopilotAlert | null;
  open?: boolean;
  onClose: () => void;
  onAction?: () => void;
}) {
  const pathname = usePathname();
  const [alert, setAlert] = useState<Alert | CopilotAlert | null>(null);
  const [relatedLogsCount, setRelatedLogsCount] = useState(0);
  const [content, setContent] = useState<CopilotContent | null>(null);
  const [seed, setSeed] = useState(0);
  const [whyOpen, setWhyOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showOnPage = pathname === '/dashboard' || pathname === '/alerts';

  const fetchAlertAndLogs = useCallback(async (id: string, useInitial?: CopilotAlert | null) => {
    setLoading(true);
    setError(null);
    if (useInitial && useInitial.id === id) {
      setAlert(useInitial);
      setContent(buildCopilotContent(useInitial as Alert, 0, seed));
      setRelatedLogsCount(0);
      setLoading(false);
      try {
        const params = new URLSearchParams({
          start: useInitial.firstSeen,
          end: new Date(new Date(useInitial.lastSeen).getTime() + 3600000).toISOString(),
          limit: '100',
        });
        if (useInitial.sourceIp) params.set('sourceIp', useInitial.sourceIp);
        const logsRes = await fetch(`/api/mock/related-logs?${params}`, { cache: 'no-store' });
        if (logsRes.ok) {
          const logsData = await logsRes.json();
          const count = (logsData.list || []).length;
          setRelatedLogsCount(count);
          setContent(buildCopilotContent(useInitial as Alert, count, seed));
        }
      } catch {
        // keep content from initial
      }
      return;
    }
    try {
      const alertRes = await fetch(`/api/mock/alerts/${id}`, { cache: 'no-store' });
      if (!alertRes.ok) {
        if (initialAlert && initialAlert.id === id) {
          setAlert(initialAlert);
          setContent(buildCopilotContent(initialAlert as Alert, 0, seed));
          setRelatedLogsCount(0);
        } else {
          setAlert(null);
          setContent(null);
          setError('Failed to load alert. It may have been removed.');
        }
        setLoading(false);
        return;
      }
      const a = await alertRes.json();
      setAlert(a);
      let count = 0;
      try {
        const params = new URLSearchParams({
          start: a.firstSeen,
          end: new Date(new Date(a.lastSeen).getTime() + 3600000).toISOString(),
          limit: '100',
        });
        if (a.sourceIp) params.set('sourceIp', a.sourceIp);
        const logsRes = await fetch(`/api/mock/related-logs?${params}`, { cache: 'no-store' });
        if (logsRes.ok) {
          const logsData = await logsRes.json();
          count = (logsData.list || []).length;
        }
      } catch {
        count = 0;
      }
      setRelatedLogsCount(count);
      setContent(buildCopilotContent(a, count, seed));
    } catch {
      if (initialAlert && initialAlert.id === id) {
        setAlert(initialAlert);
        setContent(buildCopilotContent(initialAlert as Alert, 0, seed));
      } else {
        setAlert(null);
        setContent(null);
        setError('Failed to load alert. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [seed, initialAlert]);

  useEffect(() => {
    if (selectedAlertId) {
      fetchAlertAndLogs(selectedAlertId, initialAlert ?? null);
    } else {
      setAlert(null);
      setContent(null);
      setError(null);
    }
  }, [selectedAlertId, initialAlert, fetchAlertAndLogs]);

  const handleAction = async (action: string) => {
    if (!alert) return;
    if (action === 'open_logs') {
      window.open(`/logs?search=${encodeURIComponent(alert.sourceIp)}&start=${encodeURIComponent(alert.firstSeen)}&end=${encodeURIComponent(alert.lastSeen)}`, '_blank');
      return;
    }
    if (action === 'assign') {
      const res = await fetch(`/api/mock/alerts/${alert.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
        body: JSON.stringify({ assignedTo: 'SOC ANALYST' }),
      });
      if (res.ok) {
        const updated = await res.json();
        setAlert(updated);
        onAction?.();
      }
      return;
    }
    if (['acknowledged', 'suppressed', 'false_positive', 'resolved'].includes(action)) {
      const res = await fetch(`/api/mock/alerts/${alert.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
        body: JSON.stringify({ status: action as AlertStatus }),
      });
      if (res.ok) {
        const updated = await res.json();
        setAlert(updated);
        onAction?.();
      }
    }
  };

  const regenerate = () => {
    setSeed((s) => s + 1);
    if (selectedAlertId) fetchAlertAndLogs(selectedAlertId);
  };

  if (!showOnPage) return null;

  return (
    <div
      className="fixed top-0 right-0 bottom-0 z-30 w-full max-w-[360px] flex flex-col border-l shadow-2xl transition-transform duration-300"
      style={{
        background: 'var(--bg-secondary)',
        borderColor: 'var(--border-primary)',
        boxShadow: openPanel ? '-8px 0 32px rgba(0,0,0,0.4), 0 0 24px var(--siem-primary-glow)' : 'none',
        transform: openPanel ? 'translateX(0)' : 'translateX(100%)',
      }}
    >
      <div className="p-3 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-secondary)' }}>
        <h3 className="siem-card-title mb-0 text-sm">SOC Copilot</h3>
        <div className="flex gap-2">
          {content && (
            <button
              type="button"
              onClick={regenerate}
              className="px-2 py-1 rounded text-xs font-mono"
              style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}
            >
              Regenerate
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 rounded text-xs font-mono"
            style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
          >
            Close
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-3 siem-scrollbar">
        {!selectedAlertId && (
          <p className="text-sm font-mono py-6" style={{ color: 'var(--text-muted)' }}>
            Select an alert and click &quot;Investigate&quot; to get explanation, evidence, and recommended actions.
          </p>
        )}
        {selectedAlertId && loading && !content && (
          <p className="text-sm font-mono py-6" style={{ color: 'var(--text-muted)' }}>Loading...</p>
        )}
        {selectedAlertId && !loading && error && !content && (
          <p className="text-sm font-mono py-6" style={{ color: 'var(--siem-warning)' }}>{error}</p>
        )}
        {selectedAlertId && !loading && content && alert && (
          <div className="space-y-4 text-sm">
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--siem-primary)' }}>Explain</h4>
              <p className="font-mono text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>{content.explain}</p>
            </section>
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--siem-primary)' }}>Evidence</h4>
              <ul className="space-y-2">
                {content.evidence.map((e, i) => (
                  <li key={i}>
                    <Link
                      href={e.href}
                      className="block px-2 py-1.5 rounded font-mono text-xs transition-opacity hover:opacity-90"
                      style={{ background: 'var(--bg-tertiary)', color: 'var(--siem-primary)' }}
                    >
                      {e.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--siem-primary)' }}>Next actions</h4>
              <ul className="space-y-2">
                {content.actions.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{a.label}</span>
                    <span className="text-[10px] px-1 rounded" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>{a.priority}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>confidence: {a.confidence}</span>
                    <button
                      type="button"
                      onClick={() => handleAction(a.action)}
                      className="px-2 py-1 rounded text-xs font-mono shrink-0 transition-opacity hover:opacity-90"
                      style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}
                    >
                      {a.action === 'open_logs' ? 'Open logs' : a.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <button
                type="button"
                onClick={() => setWhyOpen((o) => !o)}
                className="w-full text-left text-xs font-semibold uppercase tracking-wider py-2 rounded"
                style={{ color: 'var(--siem-primary)' }}
              >
                Why this? {whyOpen ? '▼' : '▶'}
              </button>
              {whyOpen && (
                <ul className="mt-1 space-y-1 font-mono text-xs pl-2" style={{ color: 'var(--text-muted)' }}>
                  <li>Rule: {content.why.rule}</li>
                  <li>Time range: {content.why.timeRange}</li>
                  <li>{content.why.similarCount}</li>
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
