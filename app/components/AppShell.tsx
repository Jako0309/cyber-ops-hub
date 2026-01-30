'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { CopilotProvider, useCopilot } from '../contexts/CopilotContext';
import { ToastProvider } from '../contexts/ToastContext';
import SocCopilot from './SocCopilot';

function SocCopilotGate() {
  const pathname = usePathname();
  const { selectedAlertId, selectedAlert, openCopilot, setOpenCopilot } = useCopilot();
  const show = pathname === '/dashboard' || pathname === '/alerts';
  if (!show) return null;
  return (
    <SocCopilot
      selectedAlertId={selectedAlertId}
      initialAlert={selectedAlert}
      open={openCopilot}
      onClose={() => setOpenCopilot(false)}
      onAction={() => {
        window.dispatchEvent(new CustomEvent('copilotAction'));
      }}
    />
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <CopilotProvider>
      <ToastProvider>
        {children}
        <SocCopilotGate />
      </ToastProvider>
    </CopilotProvider>
  );
}
