'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import type { Alert, AlertStatus } from '../../src/lib/siemTypes';

type Step = 1 | 2 | 3;

export default function GuidedTriageModal({
  open,
  onClose,
  initialAlertId,
  alerts,
  onAction,
}: {
  open: boolean;
  onClose: () => void;
  initialAlertId: string | null;
  alerts: Alert[];
  onAction?: () => void;
}) {
  const [step, setStep] = useState<Step>(1);
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [answers, setAnswers] = useState<{ criticalAsset: boolean; sameIpRepeat: boolean; similarHistory: boolean }>({
    criticalAsset: false,
    sameIpRepeat: false,
    similarHistory: false,
  });
  const [recommendation, setRecommendation] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && initialAlertId && alerts.length) {
      const a = alerts.find((x) => x.id === initialAlertId);
      if (a) setSelectedAlert(a);
      else setSelectedAlert(alerts[0]);
    }
    if (!open) {
      setStep(1);
      setSelectedAlert(null);
      setAnswers({ criticalAsset: false, sameIpRepeat: false, similarHistory: false });
      setRecommendation('');
    }
  }, [open, initialAlertId, alerts]);

  const sameIpIn1h = useCallback(() => {
    if (!selectedAlert) return false;
    const ip = selectedAlert.sourceIp;
    const t0 = new Date(selectedAlert.firstSeen).getTime();
    return alerts.filter((a) => a.sourceIp === ip && a.id !== selectedAlert.id && Math.abs(new Date(a.firstSeen).getTime() - t0) < 3600000).length > 0;
  }, [selectedAlert, alerts]);

  const similarHistory = useCallback(() => {
    if (!selectedAlert) return false;
    return alerts.filter((a) => a.eventType === selectedAlert.eventType && a.id !== selectedAlert.id).length > 0;
  }, [selectedAlert, alerts]);

  const goStep2 = () => {
    if (!selectedAlert) return;
    setAnswers({
      criticalAsset: false,
      sameIpRepeat: sameIpIn1h(),
      similarHistory: similarHistory(),
    });
    setStep(2);
  };

  const goStep3 = () => {
    const rec = [];
    if (answers.criticalAsset) rec.push('Critical asset involved');
    if (answers.sameIpRepeat) rec.push('Same IP repeated in 1h');
    if (answers.similarHistory) rec.push('Similar historical alerts');
    const risk = answers.criticalAsset ? 'high' : answers.sameIpRepeat ? 'medium' : 'low';
    setRecommendation(
      `Based on your answers: ${rec.length ? rec.join('; ') : 'No additional risk factors.'} Recommended disposition: **${risk}** priority. Consider acknowledging and assigning for investigation.`
    );
    setStep(3);
  };

  const handleExecute = async (action: AlertStatus | 'assign') => {
    if (!selectedAlert) return;
    setLoading(true);
    try {
      if (action === 'assign') {
        await fetch(`/api/mock/alerts/${selectedAlert.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
          body: JSON.stringify({ assignedTo: 'SOC ANALYST' }),
        });
      } else {
        await fetch(`/api/mock/alerts/${selectedAlert.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-Actor-Id': 'SOC ANALYST' },
          body: JSON.stringify({ status: action }),
        });
      }
      onAction?.();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60" aria-hidden onClick={onClose} />
      <div
        className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border shadow-2xl overflow-hidden"
        style={{
          background: 'var(--bg-secondary)',
          borderColor: 'var(--border-primary)',
          boxShadow: '0 16px 48px rgba(0,0,0,0.5), 0 0 32px var(--siem-primary-glow)',
        }}
      >
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-secondary)' }}>
          <h3 className="siem-card-title mb-0">Guided Triage</h3>
          <button type="button" onClick={onClose} className="px-3 py-1 rounded text-xs font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Close</button>
        </div>
        <div className="p-4">
          <div className="flex gap-2 mb-6">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className="flex-1 h-1 rounded-full transition-colors duration-200"
                style={{
                  background: step >= s ? 'var(--siem-primary)' : 'var(--bg-tertiary)',
                }}
              />
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>Step 1: Select an alert to triage</p>
              <select
                value={selectedAlert?.id ?? ''}
                onChange={(e) => {
                  const a = alerts.find((x) => x.id === e.target.value);
                  if (a) setSelectedAlert(a);
                }}
                className="w-full px-3 py-2 rounded text-sm font-mono"
                style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}
              >
                {alerts.slice(0, 50).map((a) => (
                  <option key={a.id} value={a.id}>{a.id} – {a.title.slice(0, 40)}</option>
                ))}
              </select>
              {selectedAlert && (
                <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  {selectedAlert.priority} · {selectedAlert.eventType} · {selectedAlert.sourceIp}
                </p>
              )}
              <button type="button" onClick={goStep2} disabled={!selectedAlert} className="px-4 py-2 rounded text-sm font-mono font-medium disabled:opacity-50" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Next</button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>Step 2: Answer key questions</p>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={answers.criticalAsset} onChange={(e) => setAnswers((a) => ({ ...a, criticalAsset: e.target.checked }))} className="w-4 h-4 rounded" style={{ accentColor: 'var(--siem-primary)' }} />
                  <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>Is this a critical asset?</span>
                </label>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>Same IP triggered multiple times in 1h?</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>{answers.sameIpRepeat ? 'Yes (auto)' : 'No'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>Similar historical alerts?</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>{answers.similarHistory ? 'Yes (auto)' : 'No'}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="px-4 py-2 rounded text-sm font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Back</button>
                <button type="button" onClick={goStep3} className="px-4 py-2 rounded text-sm font-mono font-medium" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Get recommendation</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>Step 3: Recommended disposition</p>
              <p className="text-xs font-mono leading-relaxed" style={{ color: 'var(--text-primary)' }}>{recommendation}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleExecute('acknowledged')} disabled={loading} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}>Acknowledge</button>
                <button type="button" onClick={() => handleExecute('assign')} disabled={loading} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)' }}>Assign to me</button>
                <button type="button" onClick={() => handleExecute('resolved')} disabled={loading} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--siem-success)', color: 'var(--bg-primary)' }}>Resolve</button>
                <button type="button" onClick={() => handleExecute('false_positive')} disabled={loading} className="px-3 py-1.5 rounded text-xs font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>False Positive</button>
              </div>
              <button type="button" onClick={onClose} className="block mt-4 px-4 py-2 rounded text-sm font-mono" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>Done</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
