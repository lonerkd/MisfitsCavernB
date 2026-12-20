// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/supabase/member-context', () => ({
  getMemberContext: async () => ({
    profile: { username: 'ana', role: 'Editor', created_at: '2026-01-02T00:00:00Z' },
    errors: [],
    overview: { suspended_at: '2026-12-01T00:00:00Z', suspended_reason: 'spam', projects: [{ id: 'p1', title: 'Night Shift', relation: 'owner' }] },
  }),
}));

import { SupportMemberContext } from './SupportMemberContext';

describe('SupportMemberContext', () => {
  it('shows suspension state and the member’s projects', async () => {
    render(<SupportMemberContext userId="u1" />);
    await waitFor(() => expect(screen.getByText(/Suspended/)).toBeTruthy());
    expect(screen.getByText(/spam/)).toBeTruthy();
    expect(screen.getByText('Night Shift')).toBeTruthy();
  });
});
