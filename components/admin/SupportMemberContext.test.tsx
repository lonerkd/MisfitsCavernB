// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/supabase/member-context', () => ({
  getMemberContext: async () => ({
    profile: { username: 'ana', role: 'Editor', created_at: '2026-01-02T00:00:00Z' },
    errors: [{ id: 1, created_at: '2026-12-01T00:00:00Z', message: 'boom for jo@example.com', path: '/review/abc123' }],
    overview: { suspended_at: '2026-12-01T00:00:00Z', suspended_reason: 'spam', projects: [{ id: 'p1', title: 'Night Shift', relation: 'owner' }] },
  }),
}));

import { SupportMemberContext } from './SupportMemberContext';

// Unmount before the environment goes: a render left mounted let React's scheduler touch `window` after teardown (an unhandled error that failed the push hook now and then).
afterEach(cleanup);

describe('SupportMemberContext', () => {
  it('shows suspension state and the member’s projects', async () => {
    render(<SupportMemberContext userId="u1" />);
    await waitFor(() => expect(screen.getByText(/Suspended/)).toBeTruthy());
    expect(screen.getByText(/spam/)).toBeTruthy();
    expect(screen.getByText('Night Shift')).toBeTruthy();
  });

  it('shows a stored report without its share token or email', async () => {
    render(<SupportMemberContext userId="u1" />);
    await waitFor(() => expect(screen.getByText(/boom for \[email\] · \/review\/\[token\]/)).toBeTruthy());
  });
});
