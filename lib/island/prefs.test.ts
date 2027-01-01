import { describe, expect, it } from 'vitest';
import { applyIslandPrefs, DEFAULT_ISLAND_PREFS, dotIdleMs, toIslandPrefs } from './prefs';
import { islandMode, isTypingKey, isTypingTarget, type IslandSignals } from './mode';

const busy: IslandSignals = { caps: true, capsDismissed: false, typing: false, engaged: false, zone: true, live: true, activity: true };

describe('island state switches', () => {
  it('everything is on by default and junk stays on', () => {
    expect(toIslandPrefs(null)).toEqual(DEFAULT_ISLAND_PREFS);
    expect(toIslandPrefs({ live: 'no', caps: 0 })).toEqual(DEFAULT_ISLAND_PREFS);
    expect(toIslandPrefs({ live: false }).live).toBe(false);
  });
  it('a state that is off never becomes the island’s shape', () => {
    expect(islandMode(busy)).toBe('caps');
    expect(islandMode(applyIslandPrefs(busy, { ...DEFAULT_ISLAND_PREFS, caps: false }))).toBe('live');
    expect(islandMode(applyIslandPrefs(busy, { ...DEFAULT_ISLAND_PREFS, caps: false, live: false }))).toBe('context');
    expect(islandMode(applyIslandPrefs(busy, { live: false, caps: false, context: false, activity: true, typing: true }))).toBe('activity');
    expect(islandMode(applyIslandPrefs(busy, { live: false, caps: false, context: false, activity: false, typing: true }))).toBe('rest');
  });
  it('typing off keeps the island out of its dot', () => {
    const typing = { ...busy, typing: true, caps: false, live: false, zone: false, activity: false };
    expect(islandMode(typing)).toBe('dot');
    expect(islandMode(applyIslandPrefs(typing, { ...DEFAULT_ISLAND_PREFS, typing: false }))).toBe('rest');
  });
  it('typing has one control: an old switch-off reads as the dial at Stay, so the dial never shows Dot on an island that stays', () => {
    const stored = toIslandPrefs({ typing: false, dot: 'dot' });
    expect(stored.dot).toBe('stay');
    expect(stored.typing).toBe(true);
    // Turning the dial back to Dot now really shrinks the island again.
    const typing = { ...busy, typing: true, caps: false, live: false, zone: false, activity: false };
    expect(islandMode(applyIslandPrefs(typing, { ...stored, dot: 'dot' }))).toBe('dot');
    expect(toIslandPrefs({ typing: true, dot: 'slim' })).toMatchObject({ typing: true, dot: 'slim' });
  });
  it('never touches the person’s own opening of the island', () => {
    expect(islandMode(applyIslandPrefs({ ...busy, engaged: true }, { live: false, caps: false, context: false, activity: false, typing: false }))).toBe('open');
  });
});

describe('what counts as typing (the dot)', () => {
  const field = { tagName: 'TEXTAREA' };
  const key = (k: string, target: unknown = field) => isTypingKey({ key: k, ctrlKey: false, metaKey: false, altKey: false, target });
  it('letters, Backspace, Delete and Enter in a text field', () => {
    expect(key('a')).toBe(true);
    expect(key('Backspace')).toBe(true);
    expect(key('Delete')).toBe(true);
    expect(key('Enter')).toBe(true);
    expect(key('ArrowLeft')).toBe(false);
  });
  it('choosing from a select is not typing, but text fields are targets for input events', () => {
    expect(key('a', { tagName: 'SELECT' })).toBe(false);
    expect(isTypingTarget({ tagName: 'SELECT' })).toBe(false);
    expect(isTypingTarget({ tagName: 'INPUT', type: 'text' })).toBe(true);
    expect(isTypingTarget({ tagName: 'INPUT', type: 'checkbox' })).toBe(false);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
  });
});

describe('island dials (Settings › Island expansion)', () => {
  it('dials default to the house behaviour and junk falls back', () => {
    expect(toIslandPrefs(null)).toMatchObject({ near: true, hints: true, trigger: 'hover', dot: 'dot', dotIdle: '6' });
    expect(toIslandPrefs({ trigger: 'telepathy', dot: 7, dotIdle: 'forever', near: false }))
      .toMatchObject({ trigger: 'hover', dot: 'dot', dotIdle: '6', near: false });
    expect(toIslandPrefs({ trigger: 'click', dot: 'slim', dotIdle: 'focus', hints: false }))
      .toMatchObject({ trigger: 'click', dot: 'slim', dotIdle: 'focus', hints: false });
  });
  it('dot behaviour "stay" keeps typing out of the dot, slim still shrinks', () => {
    const typing = { ...busy, typing: true, caps: false, live: false, zone: false, activity: false };
    expect(islandMode(applyIslandPrefs(typing, { ...DEFAULT_ISLAND_PREFS, dot: 'stay' }))).toBe('rest');
    expect(islandMode(applyIslandPrefs(typing, { ...DEFAULT_ISLAND_PREFS, dot: 'slim' }))).toBe('dot');
  });
  it('dot idle maps to a hold, or to focus', () => {
    expect(dotIdleMs({ dotIdle: '2.5' })).toBe(2500);
    expect(dotIdleMs({ dotIdle: '6' })).toBe(6000);
    expect(dotIdleMs({ dotIdle: 'focus' })).toBeNull();
  });
});
