// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const row = (id: string, kind: string) => ({ id, kind, target_id: `t-${id}`, reason: 'Not theirs', status: 'open', outcome: null, created_at: '2026-11-29T00:00:00Z', resolved_at: null, reporter: { username: 'riley' } });
const state = vi.hoisted(() => ({ rows: [] as unknown[], item: null as unknown, orphan: false }));

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/os', () => ({ ProtectedPage: ({ children }: { children: React.ReactNode }) => <>{children}</>, useCurrentUser: () => ({ user: { id: 'admin' } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/lib/hooks/useLoad', () => ({
  useLoad: (key: string) => ({
    data: key.startsWith('reports:') ? state.rows : key.startsWith('item:') ? state.item : state.orphan ? null : { author_id: 'j', author_name: 'jordan', hidden: false, suspended: false, suspended_reason: null },
    error: null, loading: false, reload: vi.fn(),
  }),
}));

import AdminReportsPage from './page';

afterEach(() => { cleanup(); state.orphan = false; });

describe('admin queue: pieces and media', () => {
  it('links a reported piece to its page, with hide and suspend', () => {
    state.rows = [row('1', 'portfolio')];
    state.item = { title: 'Night Shift', detail: 'unlisted', share_token: 'abc', external_url: null };
    render(<AdminReportsPage />);
    expect(screen.getByRole('link', { name: 'Open the piece' }).getAttribute('href')).toBe('/p/abc');
    expect(screen.getByRole('button', { name: 'Suspend the author' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hide the portfolio piece' })).toBeTruthy();
    expect(screen.getByText(/is visible/)).toBeTruthy();
  });

  it('links a reported media item to its external link', () => {
    state.rows = [row('2', 'media')];
    state.item = { title: 'Ref', detail: 'link', share_token: null, external_url: 'https://example.com/a' };
    render(<AdminReportsPage />);
    expect(screen.getByRole('link', { name: 'Open its link' }).getAttribute('href')).toBe('https://example.com/a');
  });

  it('says so when an uploaded file has no link', () => {
    state.rows = [row('3', 'media')];
    state.item = { title: 'Upload', detail: 'image', share_token: null, external_url: null };
    render(<AdminReportsPage />);
    expect(screen.getByText(/An image uploaded to a project/)).toBeTruthy();
  });

  it('does not call a text note an uploaded file', () => {
    state.rows = [row('4', 'media')];
    state.item = { title: 'Idea', detail: 'note', share_token: null, external_url: null };
    render(<AdminReportsPage />);
    expect(screen.getByText(/A text note inside a project/)).toBeTruthy();
    expect(screen.queryByText(/uploaded/)).toBeNull();
  });

  it('says the author is gone and offers no suspend', () => {
    state.rows = [row('5', 'media')];
    state.item = { title: 'Old', detail: 'image', share_token: null, external_url: null };
    state.orphan = true;
    render(<AdminReportsPage />);
    expect(screen.getByText(/account is gone/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Suspend the author' })).toBeNull();
  });
});

describe('admin queue: status tabs', () => {
  it('shows Open first and moves the selection when another status is picked', () => {
    state.rows = [];
    render(<AdminReportsPage />);
    expect(screen.getByRole('tab', { name: 'Open' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Resolved' }));
    expect(screen.getByRole('tab', { name: 'Resolved' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Open' }).getAttribute('aria-selected')).toBe('false');
  });
});
