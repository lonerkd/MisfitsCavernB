// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

type N = { id: string; read: boolean; title: string; body: string; created_at: string; type: string; link: string | null; project_id?: string | null };
const mute = vi.hoisted(() => vi.fn((..._a: unknown[]) => Promise.resolve()));
const feed = vi.hoisted(() => ({ items: [] as unknown[], fail: false, writeError: null as string | null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/community' }));
vi.mock('@/lib/os', () => ({ awaitOSUser: () => Promise.resolve({ id: 'u1' }) }));
vi.mock('@/lib/supabase/client', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { channel: () => channel, removeChannel: () => {} } };
});
vi.mock('@/lib/supabase/notifications', () => ({
  fetchNotifications: () => (feed.fail ? Promise.reject(new Error('offline')) : Promise.resolve(feed.items)),
  markRead: vi.fn(), markAllRead: vi.fn(), deleteNotification: () => Promise.resolve(feed.writeError), typeEnabled: () => true, getNotificationPrefs: vi.fn(),
  notificationWanted: () => true, setProjectMuted: (...a: unknown[]) => mute(...a),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
const badge = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));
const count = vi.hoisted(() => ({ n: 0 as number | undefined }));
vi.mock('@/lib/pwa/badge', () => ({ syncAppBadge: badge, unreadCount: () => Promise.resolve(count.n) }));
import NotificationBell from './NotificationBell';

// The bell now asks which island surface it sits on (its panel fits a phone differently); jsdom has no
// matchMedia, so give it the desktop answer — these tests are about the badge's name, not the panel's fit.
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;

const note = (i: number, read = false): N => ({ id: `n${i}`, read, title: 't', body: 'b', created_at: new Date().toISOString(), type: 'x', link: null });
afterEach(() => { cleanup(); feed.fail = false; feed.writeError = null; toast.mockClear(); mute.mockClear(); mute.mockImplementation(() => Promise.resolve()); });

// WCAG 2.5.3 Label in Name: the badge's visible number is part of the button's accessible name.
describe('the bell names its badge', () => {
  it('has the plain name when nothing is unread', async () => {
    feed.items = [note(1, true)];
    render(<NotificationBell />);
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeTruthy();
  });
  it('carries the number the badge shows in its accessible name', async () => {
    feed.items = [note(1), note(2), note(3)];
    render(<NotificationBell />);
    const b = await screen.findByRole('button', { name: 'Notifications, 3 unread' });
    expect(b.textContent).toContain('3');
  });
  it('says 9+ when the badge says 9+', async () => {
    feed.items = Array.from({ length: 12 }, (_, i) => note(i));
    render(<NotificationBell />);
    const b = await screen.findByRole('button', { name: 'Notifications, 9+ unread' });
    expect(b.textContent).toContain('9+');
  });
});

describe('why this', () => {
  it('explains a row on request without opening it', async () => {
    feed.items = [{ ...note(1), type: 'application' }];
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    expect(screen.queryByTestId('why-this')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Why this?' }));
    await waitFor(() => expect(screen.getByTestId('why-this').textContent).toContain('"Jobs" switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Why this?' }));
    expect(screen.queryByTestId('why-this')).toBeNull();
  });
});

describe('the bell is honest about a held push', () => {
  it('says a notification was held for quiet hours once the panel is open', async () => {
    feed.items = [{ ...note(1), push_skipped: 'quiet-hours' }, note(2)];
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    const lines = await screen.findAllByTestId('delivery-note');
    expect(lines).toHaveLength(1);
    expect(lines[0].textContent).toMatch(/quiet hours/);
  });
});

describe('the bell does not pretend', () => {
  it('a list that failed to load is not "all caught up"', async () => {
    feed.fail = true;
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load your notifications');
    expect(screen.queryByText(/all caught up/)).toBeNull();
  });
  it('a dismissal that did not save puts the notification back and says so', async () => {
    feed.items = [{ ...note(1, true), title: 'Kept' }];
    feed.writeError = 'offline';
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Could not dismiss that notification.', 'error'));
    expect(screen.getByText('Kept')).toBeTruthy();
  });
});

// BACKLOG 3.13: the installed app's icon shows the bell's unread count, and reading clears it.
describe('the installed app badge follows the bell', () => {
  it('sets the icon badge to every unread notification (as a push counts them), not only the loaded list\'s', async () => {
    badge.mockClear();
    count.n = 45;
    feed.items = [note(1), note(2), note(3, true)];
    render(<NotificationBell />);
    await waitFor(() => expect(badge).toHaveBeenLastCalledWith(45));
  });
  it('leaves the badge alone when the count cannot be read', async () => {
    badge.mockClear();
    count.n = undefined;
    feed.items = [note(1)];
    render(<NotificationBell />);
    await screen.findByRole('button', { name: /Notifications/ });
    await new Promise((r) => setTimeout(r, 20));
    expect(badge).not.toHaveBeenCalled();
  });
  it('never touches the badge when the list failed to load (a push may have just set it)', async () => {
    badge.mockClear();
    feed.fail = true;
    render(<NotificationBell />);
    await screen.findByRole('button', { name: 'Notifications' });
    await new Promise((r) => setTimeout(r, 20));
    expect(badge).not.toHaveBeenCalled();
  });
});

describe('mute this project (3.53)', () => {
  const P = '11111111-1111-4111-8111-111111111111';
  it('mutes the project from Why this?, drops its rows and keeps its call sheet', async () => {
    feed.items = [{ ...note(1), type: 'mention', title: 'mentioned', project_id: P }, { ...note(2), type: 'call_sheet', title: 'call sheet', project_id: P }];
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Why this?' }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Mute this project' }));
    await waitFor(() => expect(mute).toHaveBeenCalledWith('u1', P, true));
    await waitFor(() => expect(screen.queryByText('mentioned')).toBeNull());
    expect(screen.getByText('call sheet')).toBeTruthy();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Project muted'));
  });
  it('offers no mute for an always-on kind or a notification with no project', async () => {
    feed.items = [{ ...note(1), type: 'call_sheet', project_id: P }, { ...note(2), type: 'mention', project_id: null }];
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    for (const b of await screen.findAllByRole('button', { name: 'Why this?' })) {
      fireEvent.click(b);
      await waitFor(() => expect(screen.getByTestId('why-this').textContent).not.toBe(''));
      expect(screen.queryByRole('button', { name: 'Mute this project' })).toBeNull();
    }
  });
  it('a mute that did not save keeps the rows and says so', async () => {
    mute.mockImplementation(() => Promise.reject(new Error('offline')));
    feed.items = [{ ...note(1), type: 'mention', title: 'mentioned', project_id: P }];
    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /^Notifications/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Why this?' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mute this project' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Could not mute that project. Try again.', 'error'));
    expect(screen.getByText('mentioned')).toBeTruthy();
  });
});
