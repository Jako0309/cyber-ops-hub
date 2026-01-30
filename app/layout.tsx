import './globals.css';
import 'tdesign-react/dist/tdesign.css';
import Link from 'next/link';
import SiemNav from './components/SiemNav';
import AppShell from './components/AppShell';

export const metadata = {
  title: 'SIEM - Security Information and Event Management',
  description: 'SIEM - 赛博风格安全信息与事件管理（MVP）',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;700;900&family=Share+Tech+Mono&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans relative siem-body-scroll" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        <div className="siem-scanlines" aria-hidden></div>
        <div className="siem-grid-bg" aria-hidden></div>
        <div className="siem-glow-bg" aria-hidden></div>

        <AppShell>
          <div className="relative z-10 min-h-screen flex flex-col">
            <header className="siem-hud-bar">
              <div className="flex items-center gap-6">
                <Link href="/dashboard" className="siem-logo-text">
                  SIEM
                </Link>
                <SiemNav />
              </div>
              <div className="text-right">
                <div className="siem-section-label" style={{ color: 'var(--text-secondary)' }}>
                  OPERATOR
                </div>
                <div className="text-sm font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                  SOC ANALYST
                </div>
              </div>
            </header>

            <main className="flex-1 siem-main-scroll">
              {children}
            </main>
          </div>
        </AppShell>
      </body>
    </html>
  );
}

