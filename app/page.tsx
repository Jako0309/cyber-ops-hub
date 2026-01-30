'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * SIEM 入口：重定向到 Dashboard
 */
export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);
  return (
    <div className="siem-page flex items-center justify-center min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <div className="siem-status-dot" style={{ width: 24, height: 24 }} />
      <span className="ml-3 font-mono" style={{ color: 'var(--siem-primary)' }}>LOADING...</span>
    </div>
  );
}
