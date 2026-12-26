// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/supabase/channels', () => ({ listChannels: vi.fn(async () => []) }));
vi.mock('@/lib/supabase/messages', () => ({ sendChannelMessage: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { getUser: async () => ({ data: { user: null } }) } } }));
const meetAttendance = vi.fn();
vi.mock('@/lib/google/client', async (orig) => ({ ...(await orig<typeof import('@/lib/google/client')>()), meetAttendance: (c: string) => meetAttendance(c) }));

import { MeetActions } from './MeetActions';

afterEach(() => { cleanup(); meetAttendance.mockReset(); });

describe('MeetActions', () => {
  it('offers Join to everyone and Who joined only to the person who made the link', () => {
    render(<MeetActions link="https://meet.google.com/abc-defg-hij" mine={false} />);
    expect(screen.getByRole('link', { name: /Join the Meet/ }).getAttribute('href')).toBe('https://meet.google.com/abc-defg-hij');
    expect(screen.queryByRole('button', { name: /Who joined/ })).toBeNull();
  });

  it('says who joined and posts that line back into the channel', async () => {
    meetAttendance.mockResolvedValue([{ start: '2026-12-26T10:00:00Z', end: null, people: [{ name: 'Ana', kind: 'account', joined: null, left: null }] }]);
    const onPost = vi.fn(async () => {});
    render(<MeetActions link="https://meet.google.com/abc-defg-hij" mine onPostAttendance={onPost} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Who joined/ })); });
    expect(meetAttendance).toHaveBeenCalledWith('abc-defg-hij');
    expect(screen.getByText(/Who joined the Meet on .*: Ana\./)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Post who joined' })); });
    expect(onPost).toHaveBeenCalledWith(expect.stringMatching(/Ana/));
  });

  it('shows nothing for a link that is not a Meet link', () => {
    const { container } = render(<MeetActions link="https://example.com/x" mine />);
    expect(container.textContent).toBe('');
  });
});
