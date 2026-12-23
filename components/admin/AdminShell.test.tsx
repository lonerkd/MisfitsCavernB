// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const nav = vi.hoisted(() => ({ pathname: '/admin' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { AdminShell, ADMIN_TABS, adminTabFor } from './AdminShell';

afterEach(() => { cleanup(); nav.pathname = '/admin'; });

describe('AdminShell', () => {
  it('offers every admin screen once, in order, from the one tab row', () => {
    render(<AdminShell><p>Work</p></AdminShell>);
    const tabs = screen.getByRole('navigation', { name: 'Admin' }).querySelectorAll('a');
    expect([...tabs].map((a) => a.getAttribute('href'))).toEqual(ADMIN_TABS.map((t) => t.href));
    expect([...tabs].map((a) => a.textContent)).toEqual([
      'Overview', 'Users', 'Reports', 'Support', 'Errors', 'Hub posts', 'Analytics', 'Health',
      'Audit log', 'Crafts', 'Departments', 'Budgets', 'Formats', 'Brief questions', 'Channels', 'Path',
    ]);
    expect(new Set(ADMIN_TABS.map((t) => t.href)).size).toBe(16);
  });

  it('heads the screen with its one h1 and marks only its tab current', () => {
    nav.pathname = '/admin/users';
    render(<AdminShell><p>Work</p></AdminShell>);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['User management']);
    const current = screen.getByRole('navigation', { name: 'Admin' }).querySelectorAll('[aria-current="true"]');
    expect([...current].map((a) => a.getAttribute('href'))).toEqual(['/admin/users']);
    expect(screen.getByText('Admin')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to community' }).getAttribute('href')).toBe('/');
    expect(screen.getByText('Work')).toBeTruthy();
  });

  it('keeps the heading each screen has always opened with', () => {
    expect(ADMIN_TABS.map((t) => t.title)).toEqual([
      'Admin panel', 'User management', 'Reports', 'Support', 'Errors', 'Hub posts',
      'Analytics', 'Platform health', 'Audit logs', 'Crafts', 'Who writes what', 'Budget templates', 'Project formats', 'Brief questions',
      'Channel suggestions', 'The Path’s rules',
    ]);
  });

  it('reads the route: overview exact, screens by prefix, unknown falls back', () => {
    expect(adminTabFor('/admin').href).toBe('/admin');
    expect(adminTabFor('/admin/hub').href).toBe('/admin/hub');
    expect(adminTabFor('/admin/hub/anything').href).toBe('/admin/hub');
    expect(adminTabFor('/admin/nope').href).toBe('/admin');
    expect(adminTabFor(null).href).toBe('/admin');
  });
});
