import { describe, it, expect } from 'vitest';
import { islandMode, isDeck, isEditable, isTypingKey, type IslandSignals } from './mode';
import { islandCondition } from './condition';
import { CONTROL_KEYS, islandHidden, islandRoute } from './routes';
import { ISLAND_SCALE_MAX, ISLAND_SCALE_MIN, clampIslandScale, islandReserve } from './scale';

const idle: IslandSignals = { caps: false, capsDismissed: false, typing: false, engaged: false, zone: false, live: false, activity: false };

describe('islandMode', () => {
  it('rests when nothing is going on', () => {
    expect(islandMode(idle)).toBe('rest');
  });

  it('opens for the pointer or focus, whatever else is happening', () => {
    expect(islandMode({ ...idle, engaged: true })).toBe('open');
    expect(islandMode({ ...idle, engaged: true, typing: true, caps: true, live: true, zone: true })).toBe('open');
  });

  it('shrinks to a dot while typing — Caps Lock in a script is for capitals', () => {
    expect(islandMode({ ...idle, typing: true })).toBe('dot');
    expect(islandMode({ ...idle, typing: true, caps: true })).toBe('dot');
    expect(islandMode({ ...idle, typing: true, zone: true, live: true })).toBe('dot');
  });

  it('holds the deck open under Caps Lock until it is put away', () => {
    expect(islandMode({ ...idle, caps: true })).toBe('caps');
    expect(islandMode({ ...idle, caps: true, zone: true, live: true })).toBe('caps');
    expect(islandMode({ ...idle, caps: true, capsDismissed: true })).toBe('rest');
  });

  it('shows a live event before a hovered zone', () => {
    expect(islandMode({ ...idle, live: true, zone: true })).toBe('live');
    expect(islandMode({ ...idle, zone: true })).toBe('context');
  });

  it('counts open and caps as the full deck', () => {
    expect((['dot', 'rest', 'live', 'context', 'open', 'caps'] as const).filter(isDeck)).toEqual(['open', 'caps']);
  });
});

describe('typing', () => {
  const field = { tagName: 'TEXTAREA' };
  const key = (o: Partial<Parameters<typeof isTypingKey>[0]>) => ({ key: 'a', ctrlKey: false, metaKey: false, altKey: false, target: field, ...o });

  it('is text going into a field', () => {
    expect(isTypingKey(key({}))).toBe(true);
    expect(isTypingKey(key({ key: 'Backspace' }))).toBe(true);
    expect(isTypingKey(key({ target: { tagName: 'DIV', isContentEditable: true } }))).toBe(true);
    expect(isTypingKey(key({ target: { tagName: 'INPUT', type: 'search' } }))).toBe(true);
  });

  it('ignores a key event with no key (browser autofill sends these)', () => {
    expect(isTypingKey(key({ key: undefined as unknown as string }))).toBe(false);
  });

  it('is not a shortcut, a navigation key, or a key pressed on the page', () => {
    expect(isTypingKey(key({ ctrlKey: true, key: 'k' }))).toBe(false);
    expect(isTypingKey(key({ key: 'ArrowDown' }))).toBe(false);
    expect(isTypingKey(key({ key: 'CapsLock' }))).toBe(false);
    expect(isTypingKey(key({ target: { tagName: 'BODY' } }))).toBe(false);
    expect(isTypingKey(key({ target: { tagName: 'INPUT', type: 'checkbox' } }))).toBe(false);
    expect(isEditable(null)).toBe(false);
  });
});

describe('islandRoute', () => {
  it('names every part of the suite', () => {
    for (const path of ['/', '/community', '/projects', '/projects/abc', '/projects/abc/pitch', '/editor', '/studio', '/lounge', '/call/abc',
      '/portfolio', '/portfolio/manage', '/showcase', '/jobs', '/jobs/abc', '/crew', '/crew/abc', '/profile', '/settings', '/welcome', '/admin', '/admin/errors']) {
      const r = islandRoute(path, true);
      expect(r.title, path).not.toBe('');
      expect(r.links.length, path).toBeGreaterThan(0);
      expect(r.links.every((l) => l.href.startsWith('/') && l.href !== path), path).toBe(true);
      expect(new Set(r.links.map((l) => l.id)).size, path).toBe(r.links.length);
    }
  });

  it('offers a project’s tools only when a project is open', () => {
    expect(islandRoute('/community', false).links.map((l) => l.href)).toEqual(['/projects']);
    expect(islandRoute('/community', true).links.map((l) => l.href)).toEqual(['/projects', '/editor', '/studio', '/lounge']);
  });

  it('next places stay a short list of places, not controls (the island switches; the Map is the door)', () => {
    for (const path of ['/', '/community', '/projects/abc', '/admin']) {
      const links = islandRoute(path, true).links;
      expect(links.length).toBeLessThanOrEqual(8);
      for (const l of links) expect(l.href.startsWith('/')).toBe(true);
    }
    // The contextual deck digits never include an island verb or an app key.
    for (const verb of ['tab', 'q', 'w', 'p', '0', 'z', '~']) expect(CONTROL_KEYS).not.toContain(verb);
  });

  it('falls back to the route’s own name', () => {
    expect(islandRoute('/some-new-page').title).toBe('some new page');
  });

  // The Jobs board is where the owner goes to hire, and Crew is the place the
  // hiring flow points at: the route table has to carry a person from either
  // one to the other, by a real href the router serves — this pairing is the
  // path that was reported dead from Jobs.
  it('pairs Jobs and Crew: each offers the other by a routed href', () => {
    expect(islandRoute('/jobs', false).links).toContainEqual({ id: 'go-crew', label: 'Crew', href: '/crew' });
    expect(islandRoute('/jobs/abc', false).links.map((l) => l.href)).toEqual(['/jobs', '/crew']);
    const crew = islandRoute('/crew', false);
    expect(crew.title).toBe('Crew');
    expect(crew.links).toContainEqual({ id: 'go-jobs', label: 'Jobs board', href: '/jobs' });
    expect(islandRoute('/crew/abc', false).title).toBe('Crew member');
  });
});

describe('island size', () => {
  it('is 1 unless a usable size was saved', () => {
    for (const junk of [null, undefined, '', 'big', NaN]) expect(clampIslandScale(junk)).toBe(1);
    expect(clampIslandScale('1.15')).toBe(1.15);
    expect(clampIslandScale(0.9)).toBe(0.9);
  });

  it('stays within the slider’s range', () => {
    expect(clampIslandScale(0.1)).toBe(ISLAND_SCALE_MIN);
    expect(clampIslandScale('9')).toBe(ISLAND_SCALE_MAX);
  });

  it('asks pages for room in step with its size', () => {
    expect(islandReserve(1)).toBe(70);
    expect(islandReserve(ISLAND_SCALE_MIN)).toBeLessThan(70);
    expect(islandReserve(ISLAND_SCALE_MAX)).toBe(84);
    expect(islandReserve(50)).toBe(islandReserve(ISLAND_SCALE_MAX));
  });
});

describe('islandRoute back target', () => {
  it('has no back on the top-level places', () => {
    expect(islandRoute('/projects', false).back).toBeNull();
    expect(islandRoute('/community', false).back).toBeNull();
  });
  it('goes up one level from a project and its tools', () => {
    expect(islandRoute('/projects/p1', true).back).toEqual({ label: 'Projects', href: '/projects' });
    expect(islandRoute('/projects/p1/pitch', true).back).toEqual({ label: 'Project', href: '/projects/p1' });
    expect(islandRoute('/studio/p1', true).back).toEqual({ label: 'Project', href: '/projects/p1' });
    expect(islandRoute('/editor/p1', true).back).toEqual({ label: 'Project', href: '/projects/p1' });
  });
  it('goes back to the list from a detail page', () => {
    expect(islandRoute('/crew/c1', false).back).toEqual({ label: 'Crew', href: '/crew' });
    expect(islandRoute('/jobs/j1', false).back).toEqual({ label: 'Jobs board', href: '/jobs' });
    expect(islandRoute('/portfolio/manage', false).back).toEqual({ label: 'Portfolio', href: '/portfolio' });
  });
});

describe('islandCondition', () => {
  it('says nothing when online with nothing waiting', () => {
    expect(islandCondition({ online: true, waiting: 0 })).toEqual({ kind: 'normal', label: '' });
  });
  it('says offline, with how many are waiting', () => {
    expect(islandCondition({ online: false, waiting: 0 }).label).toBe('Offline');
    expect(islandCondition({ online: false, waiting: 3 })).toEqual({ kind: 'offline', label: 'Offline · 3 waiting' });
  });
  it('says it is sending when back online with items waiting', () => {
    expect(islandCondition({ online: true, waiting: 2 })).toEqual({ kind: 'syncing', label: 'Sending 2' });
  });
});

describe('islandMode — a running activity', () => {
  it('holds the island when nothing else is going on', () => {
    expect(islandMode({ ...idle, activity: true })).toBe('activity');
  });

  it('gives way to everything that is about what the person is doing right now', () => {
    expect(islandMode({ ...idle, activity: true, engaged: true })).toBe('open');
    expect(islandMode({ ...idle, activity: true, typing: true })).toBe('dot');
    expect(islandMode({ ...idle, activity: true, caps: true })).toBe('caps');
    expect(islandMode({ ...idle, activity: true, live: true })).toBe('live');
    expect(islandMode({ ...idle, activity: true, zone: true })).toBe('context');
  });

  it('is not a deck: its buttons are on the island itself', () => {
    expect(isDeck('activity')).toBe(false);
  });
});

describe('islandHidden — off public pages', () => {
  it('keeps app chrome off the landing while signed out or resolving', () => {
    expect(islandHidden('/', 'anon')).toBe(true);
    expect(islandHidden('/', 'resolving')).toBe(true);
  });

  it('keeps the island on Home once signed in', () => {
    expect(islandHidden('/', 'authed')).toBe(false);
    expect(islandHidden('/projects', 'authed')).toBe(false);
    expect(islandHidden('/studio', 'authed')).toBe(false);
  });

  it('keeps the island off the showcase whoever is looking', () => {
    expect(islandHidden('/showcase', 'anon')).toBe(true);
    expect(islandHidden('/showcase', 'authed')).toBe(true);
  });

  it('keeps the island off auth, legal, split and shared links', () => {
    for (const path of ['/auth', '/login', '/privacy', '/terms', '/split', '/shared/abc', '/p/abc', '/s/abc']) {
      expect(islandHidden(path, 'authed'), path).toBe(true);
    }
  });
});
