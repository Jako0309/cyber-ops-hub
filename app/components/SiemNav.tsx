'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/alerts', label: 'Alerts' },
  { href: '/logs', label: 'Logs' },
];

export default function SiemNav() {
  const pathname = usePathname();
  return (
    <nav className="siem-tabs">
      {tabs.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={`siem-tab ${pathname === href ? 'active' : ''}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
