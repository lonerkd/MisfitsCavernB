'use client';

// The one admin shell (design upgrade Wave 4, slice 1): every admin screen
// sits in the same container under the same header and the same tab row, and
// the shell owns the screen's single h1. Pages keep only their lede and their
// work — no per-page fixed header, back link or tab row of their own. The
// route table below is the whole admin area: a screen added under
// app/(suite)/admin without a tab here is caught by lib/island/admin-links.test.

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TabStrip } from '@/components/ui/TabStrip';
import s from './AdminShell.module.css';

export interface AdminTab {
  href: string;
  /** The tab's words. */
  label: string;
  /** The screen's h1 — the heading each screen has always opened with. */
  title: string;
}

export const ADMIN_TABS: AdminTab[] = [
  { href: '/admin', label: 'Overview', title: 'Admin panel' },
  { href: '/admin/users', label: 'Users', title: 'User management' },
  { href: '/admin/reports', label: 'Reports', title: 'Reports' },
  { href: '/admin/support', label: 'Support', title: 'Support' },
  { href: '/admin/errors', label: 'Errors', title: 'Errors' },
  { href: '/admin/hub', label: 'Hub posts', title: 'Hub posts' },
  { href: '/admin/analytics', label: 'Analytics', title: 'Analytics' },
  { href: '/admin/health', label: 'Health', title: 'Platform health' },
  { href: '/admin/audit-logs', label: 'Audit log', title: 'Audit logs' },
  { href: '/admin/crafts', label: 'Crafts', title: 'Crafts' },
  { href: '/admin/departments', label: 'Departments', title: 'Who writes what' },
  { href: '/admin/budget-templates', label: 'Budgets', title: 'Budget templates' },
  { href: '/admin/formats', label: 'Formats', title: 'Project formats' },
  { href: '/admin/brief-questions', label: 'Brief questions', title: 'Brief questions' },
  { href: '/admin/channel-presets', label: 'Channels', title: 'Channel suggestions' },
  { href: '/admin/path', label: 'Path', title: 'The Path’s rules' },
];

/** The tab a pathname belongs to: exact for the overview, prefix below it. */
export function adminTabFor(pathname: string | null): AdminTab {
  return ADMIN_TABS.find((t) => (t.href === '/admin' ? pathname === '/admin' : pathname === t.href || pathname?.startsWith(`${t.href}/`))) ?? ADMIN_TABS[0];
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = adminTabFor(pathname);
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <p className={s.brand}>Admin</p>
        <Link href="/" className={s.home}>Back to community</Link>
      </header>
      <nav aria-label="Admin" className={s.tabs}>
        <TabStrip label="Admin sections" value={current.href} options={ADMIN_TABS.map((t) => ({ value: t.href, label: t.label, href: t.href }))} />
      </nav>
      <h1 className={s.title}>{current.title}</h1>
      {children}
    </div>
  );
}
