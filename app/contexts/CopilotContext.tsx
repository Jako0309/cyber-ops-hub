'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

export type CopilotAlert = {
  id: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  eventType: string;
  source: string;
  severity: number;
  confidence: number;
  firstSeen: string;
  lastSeen: string;
  sourceIp: string;
  destIp: string;
  affectedAssets?: string[];
  detectionRule: string;
  assignedTo?: string;
  tags?: string[];
  [key: string]: unknown;
};

type CopilotContextValue = {
  selectedAlertId: string | null;
  selectedAlert: CopilotAlert | null;
  setSelectedAlertId: (id: string | null) => void;
  setSelectedAlert: (alert: CopilotAlert | null) => void;
  openCopilot: boolean;
  setOpenCopilot: (v: boolean) => void;
};

const CopilotContext = createContext<CopilotContextValue | null>(null);

export function CopilotProvider({ children }: { children: React.ReactNode }) {
  const [selectedAlertId, setSelectedAlertIdState] = useState<string | null>(null);
  const [selectedAlert, setSelectedAlertState] = useState<CopilotAlert | null>(null);
  const [openCopilot, setOpenCopilot] = useState(true);

  const setSelectedAlertId = useCallback((id: string | null) => {
    setSelectedAlertIdState(id);
    if (!id) setSelectedAlertState(null);
    if (id) setOpenCopilot(true);
  }, []);

  const setSelectedAlert = useCallback((alert: CopilotAlert | null) => {
    setSelectedAlertState(alert);
    if (alert) {
      setSelectedAlertIdState(alert.id);
      setOpenCopilot(true);
    }
  }, []);

  const value: CopilotContextValue = {
    selectedAlertId,
    selectedAlert,
    setSelectedAlertId,
    setSelectedAlert,
    openCopilot,
    setOpenCopilot,
  };
  return (
    <CopilotContext.Provider value={value}>
      {children}
    </CopilotContext.Provider>
  );
}

export function useCopilot() {
  const ctx = useContext(CopilotContext);
  if (!ctx) return { selectedAlertId: null, selectedAlert: null, setSelectedAlertId: () => {}, setSelectedAlert: () => {}, openCopilot: true, setOpenCopilot: () => {} };
  return ctx;
}
