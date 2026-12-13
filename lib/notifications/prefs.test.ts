import { describe, expect, it } from 'vitest';
import { ALWAYS_ON_KINDS, DEFAULT_NOTIFICATION_PREFS, MAX_MUTED, SWITCHABLE_KINDS, isAlwaysOn, notificationWanted, readPrefs, typeEnabled, withMuted } from './prefs';
import { ALWAYS_ON, KIND_SWITCHES } from './kinds';
import { holdPush, inQuietHours } from './quiet';

describe('readPrefs', () => {
  it('merges a stored object over the defaults', () => {
    expect(readPrefs({ replies: false, product: true })).toEqual({ ...DEFAULT_NOTIFICATION_PREFS, replies: false, jobs: true, product: true, leak_check: true });
  });

  it('returns the defaults for null, undefined and non-objects', () => {
    for (const v of [null, undefined, 'x', 5, true]) expect(readPrefs(v)).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });

  it('returns a copy, never the shared defaults', () => {
    expect(readPrefs(null)).not.toBe(DEFAULT_NOTIFICATION_PREFS);
  });

  it('ignores non-boolean values and keeps the default', () => {
    const bad = readPrefs({ replies: 'false', jobs: 0, product: 'yes', leak_check: null });
    expect(bad).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });

  it('drops unknown keys and ignores arrays', () => {
    expect(readPrefs({ extra: true })).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(readPrefs([false, false])).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });
});

describe('typeEnabled', () => {
  it('defaults unknown types to enabled', () => {
    expect(typeEnabled('something-new')).toBe(true);
    expect(typeEnabled('something-new', { ...DEFAULT_NOTIFICATION_PREFS, replies: false })).toBe(true);
  });

  it('maps aliases to their preference', () => {
    const off = { ...DEFAULT_NOTIFICATION_PREFS, replies: false, jobs: false, product: false };
    for (const t of ['reply', 'comment', 'job', 'application', 'product']) expect(typeEnabled(t, off)).toBe(false);
    const on = { ...DEFAULT_NOTIFICATION_PREFS, replies: true, jobs: true, product: true };
    for (const t of ['reply', 'comment', 'job', 'application', 'product']) expect(typeEnabled(t, on)).toBe(true);
  });

  it('uses the defaults when no prefs are given (product is off)', () => {
    expect(typeEnabled('reply')).toBe(true);
    expect(typeEnabled('product')).toBe(false);
  });

  it('a malformed stored value cannot switch a type on or off', () => {
    // Malformed product value must not enable product (default off).
    expect(typeEnabled('product', readPrefs({ product: 'true' }))).toBe(false);
    expect(typeEnabled('product', readPrefs({ product: 1 }))).toBe(false);
    // Malformed replies value keeps the default (on), not a silent off.
    expect(typeEnabled('reply', readPrefs({ replies: 'false' }))).toBe(true);
  });
});

describe('a switch for each kind (3.53 slice 5)', () => {
  it('every switchable kind is on by default and off once stored false', () => {
    for (const { type } of KIND_SWITCHES) {
      expect(typeEnabled(type)).toBe(true);
      expect(typeEnabled(type, readPrefs({ kinds: { [type]: false } }))).toBe(false);
    }
  });
  it('switching one kind off leaves the others on', () => {
    const prefs = readPrefs({ kinds: { permit: false } });
    expect(typeEnabled('permit', prefs)).toBe(false);
    expect(typeEnabled('cut_notes', prefs)).toBe(true);
    expect(typeEnabled('reply', prefs)).toBe(true);
  });
  it('an always-on kind cannot be switched off by a stored value', () => {
    const prefs = readPrefs({ kinds: Object.fromEntries(Object.keys(ALWAYS_ON).map((t) => [t, false])) });
    expect(prefs.kinds).toEqual({});
    for (const t of Object.keys(ALWAYS_ON)) expect(typeEnabled(t, prefs)).toBe(true);
  });
  it('keeps only a real false for a known kind', () => {
    expect(readPrefs({ kinds: { permit: 'false', budget: 0, mention: true, nope: false } }).kinds).toEqual({});
    expect(readPrefs({ kinds: [false] }).kinds).toEqual({});
  });
  it('no kind is both switchable and always on, and none is listed twice', () => {
    const types = KIND_SWITCHES.map((k) => k.type);
    expect(new Set(types).size).toBe(types.length);
    for (const t of types) expect(ALWAYS_ON[t]).toBeUndefined();
  });
  it('the words in kinds.ts cover exactly the kinds prefs.ts switches and keeps on', () => {
    expect(KIND_SWITCHES.map((k) => k.type).sort()).toEqual([...SWITCHABLE_KINDS].sort());
    expect(Object.keys(ALWAYS_ON).sort()).toEqual([...ALWAYS_ON_KINDS].sort());
  });
});

describe('quiet hours', () => {
  const q = { on: true, start: '22:00', end: '07:00', tz: 'America/Toronto' };
  // 2026-11-22 is standard time in Toronto (UTC-5): 03:30Z is 22:30 there, 12:30Z is 07:30, 17:00Z is noon.
  const at = (iso: string) => new Date(iso);
  it('holds inside a window that crosses midnight, in the person’s own zone', () => {
    expect(inQuietHours(q, at('2026-11-22T03:30:00Z'))).toBe(true);   // 22:30 local
    expect(inQuietHours(q, at('2026-11-22T11:30:00Z'))).toBe(true);   // 06:30 local
    expect(inQuietHours(q, at('2026-11-22T12:30:00Z'))).toBe(false);  // 07:30 local
    expect(inQuietHours(q, at('2026-11-22T17:00:00Z'))).toBe(false);  // noon local
  });
  it('a same-day window works too, and the end is not inside it', () => {
    const lunch = { on: true, start: '12:00', end: '13:00', tz: 'UTC' };
    expect(inQuietHours(lunch, at('2026-11-22T12:00:00Z'))).toBe(true);
    expect(inQuietHours(lunch, at('2026-11-22T13:00:00Z'))).toBe(false);
  });
  it('is never on when off, or when the window or the zone is not valid', () => {
    const now = at('2026-11-22T03:30:00Z');
    expect(inQuietHours({ ...q, on: false }, now)).toBe(false);
    expect(inQuietHours({ ...q, start: '22:00', end: '22:00' }, now)).toBe(false);
    expect(inQuietHours({ ...q, start: '25:00' }, now)).toBe(false);
    expect(inQuietHours({ ...q, tz: 'Not/AZone' }, now)).toBe(false);
  });
  it('holds a normal push but never a call sheet', () => {
    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, quiet: q };
    const night = at('2026-11-22T03:30:00Z');
    expect(holdPush('reply', prefs, night)).toBe(true);
    expect(holdPush('budget', prefs, night)).toBe(true);
    expect(holdPush('call_sheet', prefs, night)).toBe(false);
    expect(holdPush('reply', DEFAULT_NOTIFICATION_PREFS, night)).toBe(false);
  });
  it('reads a stored block, keeping the default for any part that is not valid', () => {
    expect(readPrefs({ quiet: { on: true, start: '21:30', end: '06:00', tz: 'Europe/Lisbon' } }).quiet).toEqual({ on: true, start: '21:30', end: '06:00', tz: 'Europe/Lisbon' });
    expect(readPrefs({ quiet: { on: 'yes', start: '9pm', end: 5, tz: 'nope' } }).quiet).toEqual({ on: false, start: '22:00', end: '07:00', tz: 'UTC' });
    expect(readPrefs({ replies: false }).quiet).toEqual(DEFAULT_NOTIFICATION_PREFS.quiet);
  });
});

describe('muting one project (3.53)', () => {
  it('isAlwaysOn names exactly the four kinds with no switch', () => {
    for (const k of ALWAYS_ON_KINDS) expect(isAlwaysOn(k)).toBe(true);
    for (const k of SWITCHABLE_KINDS) expect(isAlwaysOn(k)).toBe(false);
    expect(isAlwaysOn('anything_else')).toBe(false);
  });
  const A = '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b';
  const B = '0a1b2c3d-4e5f-4061-8728-394a5b6c7d8e';

  it('keeps only project ids, once each, lower case', () => {
    expect(readPrefs({ muted: [A, A.toUpperCase(), 'not-an-id', 5, null, B] }).muted).toEqual([A, B]);
    expect(readPrefs({ muted: 'x' }).muted).toEqual([]);
    expect(readPrefs({}).muted).toEqual([]);
  });

  it('keeps at most MAX_MUTED, the newest', () => {
    const ids = Array.from({ length: MAX_MUTED + 5 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    const kept = readPrefs({ muted: ids }).muted;
    expect(kept).toHaveLength(MAX_MUTED);
    expect(kept.at(-1)).toBe(ids.at(-1));
    expect(withMuted(kept, A, true)).toHaveLength(MAX_MUTED);
  });

  it('adds and removes one project', () => {
    expect(withMuted([], A, true)).toEqual([A]);
    expect(withMuted([A], A.toUpperCase(), true)).toEqual([A]);
    expect(withMuted([A, B], A, false)).toEqual([B]);
    expect(withMuted([B], A, false)).toEqual([B]);
  });

  it('a muted project’s notifications stop, an always-on kind and other projects still reach the person', () => {
    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, muted: [A] };
    expect(notificationWanted({ type: 'mention', project_id: A }, prefs)).toBe(false);
    expect(notificationWanted({ type: 'permit', project_id: A.toUpperCase() }, prefs)).toBe(false);
    expect(notificationWanted({ type: 'mention', project_id: B }, prefs)).toBe(true);
    expect(notificationWanted({ type: 'mention', project_id: null }, prefs)).toBe(true);
    for (const type of Object.keys(ALWAYS_ON)) expect(notificationWanted({ type, project_id: A }, prefs)).toBe(true);
  });

  it('a kind switched off stays off whatever the project', () => {
    expect(notificationWanted({ type: 'permit', project_id: B }, { ...DEFAULT_NOTIFICATION_PREFS, kinds: { permit: false } })).toBe(false);
    expect(notificationWanted({ type: 'permit' })).toBe(true);
  });
});
