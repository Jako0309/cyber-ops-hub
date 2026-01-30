'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

type ToastItem = {
  id: string;
  message: string;
  undo?: () => void;
  expiresAt: number;
};

type ToastContextValue = {
  showToast: (message: string, undo?: () => void) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const UNDO_TTL_MS = 5000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, undo?: () => void) => {
    const id = `toast-${Date.now()}`;
    const expiresAt = Date.now() + UNDO_TTL_MS;
    setToasts((prev) => [...prev.filter((t) => t.expiresAt > Date.now()), { id, message, undo, expiresAt }]);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setToasts((prev) => prev.filter((t) => t.expiresAt > now));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleUndo = useCallback((t: ToastItem) => {
    t.undo?.();
    removeToast(t.id);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 left-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none" style={{ maxWidth: 420 }}>
        <div className="pointer-events-auto flex flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg shadow-lg border font-mono text-sm animate-[siem-fade-in-up_0.25s_ease-out]"
              style={{
                background: 'var(--bg-tertiary)',
                borderColor: 'var(--border-primary)',
                color: 'var(--text-primary)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.4), 0 0 16px var(--siem-primary-glow)',
              }}
            >
              <span>{t.message}</span>
              {t.undo && (
                <button
                  type="button"
                  onClick={() => handleUndo(t)}
                  className="shrink-0 px-3 py-1 rounded text-xs font-semibold transition-opacity hover:opacity-90"
                  style={{ background: 'var(--siem-primary)', color: 'var(--bg-primary)' }}
                >
                  Undo
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) return { showToast: (_m: string, _u?: () => void) => {} };
  return ctx;
}
