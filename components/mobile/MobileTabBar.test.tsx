// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { render, cleanup } from '@testing-library/react';

const phone = vi.hoisted(() => ({ typing: false, surface: 'pill', search: '', descriptor: null as null | Record<string, unknown> }));

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/os', () => ({
  useSession: () => ({ status: 'authed' }),
  useProject: () => ({ projects: [], activeProject: null, setActiveProject: () => {} }),
}));
vi.mock('@/lib/os/PillContext', () => ({ usePill: () => ({ activeDescriptor: phone.descriptor }) }));
vi.mock('@/lib/os/project-switch', () => ({ useSwitchProject: () => () => {} }));
vi.mock('@/lib/island/routes', () => ({ islandRoute: () => ({ title: 'Community', back: null }) }));
vi.mock('@/lib/island/onset', () => ({ ON_SET_HREF: '/onset' }));
vi.mock('@/lib/island/useOnSet', () => ({ useOnSet: () => null }));
vi.mock('@/lib/island/useIslandCondition', () => ({ useIslandCondition: () => ({ label: '', kind: 'ok' }) }));
vi.mock('@/lib/island/useIslandSurface', () => ({ useIslandSurface: () => phone.surface }));
vi.mock('@/lib/supabase/messages', () => ({ getLoungeUnread: () => Promise.resolve({ channels: {}, people: {} }) }));
vi.mock('@/lib/hooks/useSearchParam', () => ({ useLocationSearch: () => phone.search }));
vi.mock('@/lib/os/usePhone', async (orig) => ({ ...(await orig<typeof import('@/lib/os/usePhone')>()), usePhoneLayout: () => ({ phone: true, landscape: false, keyboard: phone.typing ? 300 : 0, typing: phone.typing, height: 500, offset: 0, shown: phone.typing ? 300 : 0 }) }));
vi.mock('./Capture', () => ({ CaptureSheet: () => null, fromShare: (q: URLSearchParams) => (q.get('text') ? { kind: 'note' } : null), useOutbox: () => [] }));

import MobileTabBar, { activeToolHref } from './MobileTabBar';

const bar = (c: HTMLElement) => c.querySelector('[data-mobile-tabbar]') as HTMLElement;

describe('MobileTabBar and the keyboard', () => {
  const focusField = () => { const i = document.createElement('input'); document.body.appendChild(i); i.focus(); return i; };
  beforeEach(() => { cleanup(); phone.typing = false; (document.activeElement as HTMLElement | null)?.blur?.(); document.querySelectorAll('input').forEach((i) => i.remove()); });

  it('is shown, reachable and announced while the keyboard is down', () => {
    const { container } = render(<MobileTabBar />);
    const nav = bar(container);
    expect(nav.getAttribute('data-keyboard')).toBe('down');
    expect(nav.getAttribute('aria-hidden')).toBeNull();
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(nav.className).not.toMatch(/hidden/);
  });

  it('steps aside while the keyboard is up: slid away, inert and hidden from screen readers', () => {
    phone.typing = true;
    focusField();
    const { container } = render(<MobileTabBar />);
    const nav = bar(container);
    expect(nav.getAttribute('data-keyboard')).toBe('up');
    expect(nav.getAttribute('aria-hidden')).toBe('true');
    expect(nav.hasAttribute('inert')).toBe(true);
    expect(nav.className).toMatch(/hidden/);
  });

  it('comes back when the keyboard closes', () => {
    phone.typing = true;
    focusField();
    const { container, rerender } = render(<MobileTabBar />);
    expect(bar(container).hasAttribute('inert')).toBe(true);
    phone.typing = false;
    rerender(<MobileTabBar />);
    const nav = bar(container);
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(nav.getAttribute('aria-hidden')).toBeNull();
    expect(nav.className).not.toMatch(/hidden/);
  });
  it('stays up while a checkbox, radio or slider has focus: none of them raises a keyboard', () => {
    for (const type of ['checkbox', 'radio', 'range']) {
      cleanup(); document.querySelectorAll('input').forEach((i) => i.remove());
      const i = document.createElement('input'); i.type = type; document.body.appendChild(i); i.focus();
      const { container } = render(<MobileTabBar />);
      expect(bar(container).getAttribute('data-keyboard'), type).toBe('down');
      expect(bar(container).hasAttribute('inert'), type).toBe(false);
    }
  });
});

describe('MobileTabBar and a share in the address', () => {
  beforeEach(() => { cleanup(); phone.typing = false; phone.surface = 'pill'; phone.search = '?text=hello'; });
  afterAll(() => { phone.surface = 'pill'; phone.search = ''; });

  it('takes it out of the address where the pill is the surface', () => {
    const tidy = vi.spyOn(history, 'replaceState');
    render(<MobileTabBar />);
    expect(tidy).toHaveBeenCalledWith(history.state, '', '/');
    tidy.mockRestore();
  });

  it('leaves it alone where the pill is not shown', () => {
    phone.surface = 'dock';
    const tidy = vi.spyOn(history, 'replaceState');
    render(<MobileTabBar />);
    expect(tidy).not.toHaveBeenCalled();
    tidy.mockRestore();
  });
});

describe('MobileTabBar holds work that must not be lost', () => {
  beforeEach(() => { cleanup(); phone.typing = false; phone.surface = 'pill'; });

  it('shows a recording with its clock and a Stop that runs, and not a lower kind such as the music', async () => {
    const { activityStore } = await import('@/lib/island/activityStore');
    const { act, fireEvent } = await import('@testing-library/react');
    const stop = vi.fn();
    activityStore.set({ id: 'music', kind: 'music', title: 'Song', detail: 'Artist' });
    const { container } = render(<MobileTabBar />);
    expect(container.querySelector('[data-activity]')).toBeNull();
    act(() => activityStore.set({ id: 'recording', kind: 'recording', title: 'Recording', detail: '0:07', controls: [{ id: 'stop', label: 'Stop', run: stop }] }));
    const held = container.querySelector('[data-activity="recording"]') as HTMLElement;
    expect(held.textContent).toContain('Recording · 0:07');
    fireEvent.click(held.querySelector('button')!);
    expect(stop).toHaveBeenCalled();
    act(() => { activityStore.clear('recording'); activityStore.clear('music'); });
    expect(container.querySelector('[data-activity]')).toBeNull();
  });
});

describe('activeToolHref — the Tools tiles', () => {
  const tools = [{ href: '/studio' }, { href: '/studio?tab=library&section=sound' }, { href: '/#updates' }, { href: '/jobs' }];
  it('Sound lights on its section address, outranking the Studio tile', () => {
    expect(activeToolHref(tools, '/studio', '?tab=library&section=sound')).toBe('/studio?tab=library&section=sound');
    expect(activeToolHref(tools, '/studio', '?tab=library&section=sound&sound=search')).toBe('/studio?tab=library&section=sound');
  });
  it('Studio lights elsewhere in the Studio, and a hash tile never does', () => {
    expect(activeToolHref(tools, '/studio', '?tab=library')).toBe('/studio');
    expect(activeToolHref(tools, '/', '')).toBeNull();
    expect(activeToolHref(tools, '/jobs/abc', '')).toBe('/jobs');
  });
});

describe('MobileTabBar and the brain’s jumps', () => {
  beforeEach(() => { cleanup(); phone.typing = false; phone.surface = 'pill'; phone.search = ''; phone.descriptor = null; });
  afterAll(() => { phone.descriptor = null; });

  it('the Everything sheet carries next-up jumps (switching), and pressing one runs it and closes', async () => {
    const { fireEvent, screen } = await import('@testing-library/react');
    const go = vi.fn();
    phone.descriptor = { module: 'studio', title: 'Studio', jumps: [{ id: 'need:x', label: 'Estimate the budget', onClick: go }] };
    render(<MobileTabBar />);
    fireEvent.click(screen.getByRole('button', { name: /^Menu\./ }));
    expect(screen.getByText(/Next up/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Estimate the budget' }));
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Estimate the budget' })).toBeNull();
  });
});

describe('MobileTabBar sheet order (owner, 2026-12-13)', () => {
  it('Home, Projects, Search, tools in workflow order, then Updates, Profile, Sound, Settings last', async () => {
    const { fireEvent, screen } = await import('@testing-library/react');
    cleanup();
    phone.descriptor = null;
    render(<MobileTabBar />);
    fireEvent.click(screen.getByRole('button', { name: /^Menu\./ }));
    const labels = [...document.querySelectorAll('a, button')]
      .map((el) => (el.textContent ?? '').trim())
      .filter((t) => ['Home', 'Projects', 'Search everything', 'Script', 'Studio', 'Jobs', 'Crew', 'Lounge', 'Portfolio', 'Updates', 'Profile', 'Sound', 'Settings'].includes(t));
    expect(labels).toEqual([
      'Home', 'Projects', 'Search everything',
      'Script', 'Studio', 'Jobs', 'Crew', 'Lounge', 'Portfolio',
      'Updates', 'Profile', 'Sound', 'Settings',
    ]);
  });
});
