import { describe, expect, it } from 'vitest';
import { librarySections, resolveProjectParam, resolveStudioAddress, resolveStudioTab, visibleStudioTabs } from './studio-tabs';

describe('visibleStudioTabs', () => {
  it('keeps only the notes tabs for a format with no phases', () => {
    expect(visibleStudioTabs({ phased: false })).toEqual(['overview', 'library', 'share']);
  });
  it('keeps the six tabs for a phased project', () => {
    expect(visibleStudioTabs({ phased: true })).toEqual(['overview', 'story', 'library', 'production', 'post', 'share']);
  });
  it('shows every tab while progress has not loaded', () => {
    expect(visibleStudioTabs(null)).toContain('production');
  });
});

describe('librarySections', () => {
  it('is the material layer: references, find, boards, sound, pitch, promos', () => {
    expect(librarySections({ phased: true })).toEqual(['references', 'find', 'boards', 'sound', 'pitch', 'promos']);
  });
  it('hides Promos without the distribution module', () => {
    expect(librarySections({ phased: true }, { distribution: false })).toEqual(['references', 'find', 'boards', 'sound', 'pitch']);
  });
  it('keeps references, find, boards and sound for a notes project; pitch and promos hide with the phases', () => {
    expect(librarySections({ phased: false })).toEqual(['references', 'find', 'boards', 'sound']);
  });
  it('keeps Pitch for a notes project that already has a pitch board, and still no Promos', () => {
    expect(librarySections({ phased: false }, { pitchBoard: true })).toEqual(['references', 'find', 'boards', 'sound', 'pitch']);
  });
});

describe('resolveStudioTab', () => {
  const notes = visibleStudioTabs({ phased: false });
  it('lands a hidden or unknown tab on the Overview', () => {
    expect(resolveStudioTab('production', notes)).toBe('overview');
    expect(resolveStudioTab('nonsense', notes)).toBe('overview');
    expect(resolveStudioTab(null, notes)).toBe('overview');
  });
  it('keeps a shown tab', () => {
    expect(resolveStudioTab('library', notes)).toBe('library');
  });
});

describe('resolveStudioAddress', () => {
  it('lands the old Scenes tab on Story § Scenes', () => {
    expect(resolveStudioAddress('scenes', null, null)).toEqual({ tab: 'story', view: null, section: 'scenes' });
  });
  it('lands the old Pitch and Promos tabs in the Library', () => {
    expect(resolveStudioAddress('pitch', null, null)).toEqual({ tab: 'library', view: null, section: 'pitch' });
    expect(resolveStudioAddress('promos', null, null)).toEqual({ tab: 'library', view: null, section: 'promos' });
  });
  it('opens the breakdown in Production (Prep), including links from when it was a Story section', () => {
    expect(resolveStudioAddress('production', 'breakdown', null)).toEqual({ tab: 'production', view: 'breakdown', section: null });
    expect(resolveStudioAddress('story', 'breakdown', null)).toEqual({ tab: 'production', view: 'breakdown', section: null });
    expect(resolveStudioAddress('story', null, 'breakdown')).toEqual({ tab: 'production', view: 'breakdown', section: null });
  });
  it('opens Find as a Library section (it used to be a pop-up)', () => {
    expect(resolveStudioAddress('library', null, 'find')).toEqual({ tab: 'library', view: null, section: 'find' });
    expect(resolveStudioAddress('story', null, 'find')).toEqual({ tab: 'story', view: null, section: null });
  });
  it('keeps Sound as a Library section', () => {
    expect(resolveStudioAddress('library', null, 'sound')).toEqual({ tab: 'library', view: null, section: 'sound' });
  });
  it('reads the Library boards switch as a section', () => {
    expect(resolveStudioAddress('library', 'boards', null)).toEqual({ tab: 'library', view: null, section: 'boards' });
  });
  it('opens Characters as its own Story section, beside Scenes and World', () => {
    expect(resolveStudioAddress('story', null, 'characters')).toEqual({ tab: 'story', view: null, section: 'characters' });
    expect(resolveStudioAddress('story', 'story', 'characters')).toEqual({ tab: 'story', view: null, section: 'characters' });
    expect(resolveStudioAddress('library', null, 'characters')).toEqual({ tab: 'library', view: null, section: null });
  });
  it('keeps the story and world views, and lets a section beside them win', () => {
    expect(resolveStudioAddress('story', 'world', null)).toEqual({ tab: 'story', view: 'world', section: null });
    expect(resolveStudioAddress('production', 'world', null)).toEqual({ tab: 'story', view: 'world', section: null });
    expect(resolveStudioAddress('story', 'world', 'scenes')).toEqual({ tab: 'story', view: null, section: 'scenes' });
  });
  it('keeps post tools in Post and production tools in Production', () => {
    expect(resolveStudioAddress('production', 'vfx', null)).toEqual({ tab: 'post', view: 'vfx', section: null });
    expect(resolveStudioAddress('production', 'schedule', null)).toEqual({ tab: 'production', view: 'schedule', section: null });
    expect(resolveStudioAddress('post', null, 'pipeline')).toEqual({ tab: 'post', view: null, section: 'pipeline' });
  });
  it('drops a section that does not belong to its tab, and unknown tabs land on the Overview', () => {
    expect(resolveStudioAddress('library', null, 'scenes')).toEqual({ tab: 'library', view: null, section: null });
    expect(resolveStudioAddress('nonsense', null, null)).toEqual({ tab: 'overview', view: null, section: null });
    expect(resolveStudioAddress(null, null, null)).toEqual({ tab: 'overview', view: null, section: null });
  });
});

describe('resolveProjectParam', () => {
  it('applies a known project and strips the param', () => {
    expect(resolveProjectParam('p2', ['p1', 'p2'], 'p1', false)).toEqual({ apply: 'p2', strip: true });
  });
  it('strips without applying when that project is already open', () => {
    expect(resolveProjectParam('p1', ['p1'], 'p1', false)).toEqual({ apply: null, strip: true });
  });
  it('an unknown id is a no-op, and the param still leaves the address', () => {
    expect(resolveProjectParam('nope', ['p1'], 'p1', false)).toEqual({ apply: null, strip: true });
  });
  it('waits while the project list is still loading', () => {
    expect(resolveProjectParam('p2', [], null, true)).toEqual({ apply: null, strip: false });
  });
  it('no param, nothing to do', () => {
    expect(resolveProjectParam(null, ['p1'], 'p1', false)).toEqual({ apply: null, strip: false });
  });
});
