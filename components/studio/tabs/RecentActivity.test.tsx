// @vitest-environment jsdom
// A failed activity read shows an error with Retry, never "Nothing yet".
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/activity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase/activity')>()),
  getProjectActivities: get,
}));
vi.mock('@/lib/supabase/client', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { channel: () => channel, removeChannel: vi.fn() } };
});

import { ActivityList, useProjectActivity } from './RecentActivity';

function Harness() {
  return <ActivityList activity={useProjectActivity('p1')} emptyText="Nothing yet." />;
}
const row = { id: 'a1', user_id: 'u1', action: 'added a beat', target_type: 'beat', target_id: 'b1', created_at: '2026-12-01T10:00:00Z', profiles: { username: 'sam' } };

afterEach(() => { cleanup(); vi.restoreAllMocks(); get.mockReset(); });

describe('Recent activity', () => {
  it('shows the error, not the empty state, when the read fails, and Retry reads again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    get.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([row]);
    render(<Harness />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the project’s recent activity.');
    expect(screen.queryByText('Nothing yet.')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('added a beat');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says nothing yet only after an empty answer', async () => {
    get.mockResolvedValue([]);
    render(<Harness />);
    expect(screen.queryByText('Nothing yet.')).toBeNull();
    await screen.findByText('Nothing yet.');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
