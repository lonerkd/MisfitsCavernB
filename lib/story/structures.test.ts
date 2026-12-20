import { describe, it, expect } from 'vitest';
import { STRUCTURES, getStructure, checkCoverage } from './structures';

describe('story structures', () => {
  it('has unique ids', () => {
    const ids = STRUCTURES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('getStructure returns none for unknown', () => {
    expect(getStructure('nope')).toBeUndefined();
  });
  it('none has no beats', () => {
    expect(getStructure('none')!.beats).toHaveLength(0);
  });
  it('checkCoverage marks a beat covered when a scene is near', () => {
    const s = getStructure('three-act')!;
    const positions = [0.12, 0.25, 0.5, 0.75, 0.9, 1.0];
    const cov = checkCoverage(s, positions);
    expect(cov.every((c) => c.covered)).toBe(true);
  });
  it('checkCoverage reports missing beats', () => {
    const s = getStructure('three-act')!;
    const cov = checkCoverage(s, [0.5]);
    const missing = cov.filter((c) => !c.covered);
    expect(missing.length).toBeGreaterThan(0);
  });
  it('empty scenes => no beat covered', () => {
    const s = getStructure('three-act')!;
    const cov = checkCoverage(s, []);
    expect(cov.every((c) => !c.covered)).toBe(true);
  });
});

import { structuresFor, defaultStructure, beatAt } from './structures';
import { BEAT_ASKS, askOf } from './asks';
import { FORM_WORDS, formOf, type CreativeForm } from './forms';

describe('structures for every form (3.80)', () => {
  const forms = Object.keys(FORM_WORDS) as CreativeForm[];

  it('film is offered exactly what it always was, in the same order, beat for beat', () => {
    expect(structuresFor('film').map((s) => s.id)).toEqual(['three-act', 'five-act', 'heros-journey', 'story-circle', 'seven-point', 'beat-sheet', 'none']);
    expect(defaultStructure('film')).toBe('three-act');
    expect(getStructure('three-act')!.beats.map((b) => [b.name, b.position])).toEqual([
      ['Inciting incident', 0.12], ['First plot point', 0.25], ['Midpoint', 0.5], ['Second plot point', 0.75], ['Climax', 0.9], ['Resolution', 1.0],
    ]);
    expect(getStructure('beat-sheet')!.beats).toHaveLength(15);
    expect(getStructure('heros-journey')!.beats).toHaveLength(12);
  });

  it('a song gets song forms, a book chapter arcs, a game level flow, a series episode formats', () => {
    expect(defaultStructure('music')).toBe('verse-chorus');
    expect(structuresFor('music').map((s) => s.id)).toEqual(expect.arrayContaining(['verse-chorus', 'pre-chorus', 'aaba', 'twelve-bar', 'album-arc']));
    expect(defaultStructure('book')).toBe('scene-sequel');
    expect(structuresFor('book').map((s) => s.id)).toEqual(expect.arrayContaining(['kishotenketsu', 'nonfiction-arc', 'comic-issue']));
    expect(defaultStructure('game')).toBe('level-flow');
    expect(structuresFor('game').map((s) => s.id)).toEqual(expect.arrayContaining(['tension-curve', 'quest-arc']));
    expect(defaultStructure('series')).toBe('teaser-four-acts');
    expect(defaultStructure('podcast')).toBe('interview-episode');
    expect(defaultStructure('youtube')).toBe('hook-retain-payoff');
    expect(defaultStructure('design')).toBe('double-diamond');
    expect(defaultStructure('advertising')).toBe('aida');
    expect(structuresFor('music').map((s) => s.id)).not.toContain('beat-sheet');
  });

  it.each(forms)('%s: every structure it is offered exists, once, and None comes last', (form) => {
    const ids = structuresFor(form).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[ids.length - 1]).toBe('none');
    expect(ids.length).toBeGreaterThan(1);
  });

  it('a form the suite does not know is offered every structure', () => {
    expect(structuresFor('other')).toHaveLength(STRUCTURES.length);
    expect(structuresFor(undefined)).toHaveLength(STRUCTURES.length);
  });

  it('every structure is offered to some form', () => {
    const offered = new Set(forms.filter((f) => f !== 'other').flatMap((f) => structuresFor(f).map((s) => s.id)));
    for (const s of STRUCTURES) expect(offered.has(s.id)).toBe(true);
  });

  it('a structure chosen before stays in the list, so it is never swapped silently', () => {
    const ids = structuresFor('music', 'beat-sheet').map((s) => s.id);
    expect(ids).toContain('beat-sheet');
    expect(ids[ids.length - 1]).toBe('none');
    expect(structuresFor('music', 'nope').map((s) => s.id)).not.toContain('nope');
  });

  it.each(STRUCTURES.filter((s) => s.beats.length))('$name: beats run in order from 0 to 1, each asks a question', (s) => {
    const positions = s.beats.map((b) => b.position);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const b of s.beats) {
      expect(b.position).toBeGreaterThanOrEqual(0);
      expect(b.position).toBeLessThanOrEqual(1);
      expect(b.purpose.trim()).not.toBe('');
      expect(BEAT_ASKS[s.id]?.[b.name]?.trim().endsWith('?')).toBe(true);
    }
    expect(new Set(s.beats.map((b) => b.name)).size).toBe(s.beats.length);
  });

  it('every structure the asks name exists, with every beat named; a beat with no ask gets a plain one', () => {
    for (const [id, asks] of Object.entries(BEAT_ASKS)) {
      const s = getStructure(id)!;
      expect(s).toBeTruthy();
      expect(Object.keys(asks).sort()).toEqual(s.beats.map((b) => b.name).sort());
    }
    expect(askOf('nope', { name: 'X', purpose: 'The turning point.' })).toBe('Does this part do what this beat is for: the turning point?');
  });

  it('beatAt finds the nearest beat, the earlier on a tie', () => {
    const s = getStructure('three-act')!;
    expect(beatAt(s, 0.48)!.name).toBe('Midpoint');
    expect(beatAt(s, 0)!.name).toBe('Inciting incident');
    expect(beatAt(getStructure('none')!, 0.5)).toBeNull();
  });
});

describe('formOf', () => {
  it.each([
    ['Feature', 'film'], ['Short Film', 'film'], ['Music Video', 'film'], ['Commercial', 'film'],
    ['Series', 'series'], ['Web Series', 'series'], ['Documentary', 'documentary'], ['Podcast', 'podcast'],
    ['Video Game', 'game'], ['YouTube', 'youtube'], ['Blog / Newsletter', 'blog'], ['Advertising', 'advertising'], ['Copywriting', 'advertising'],
    ['Music', 'music'], ['  album ', 'music'], ['EP', 'music'], ['Book', 'book'], ['Novel', 'book'], ['Comic', 'book'],
    ['Design', 'design'], ['Illustration', 'design'], ['Visual Art', 'design'], ['Brand', 'design'],
    ['Notes', 'other'], ['Other', 'other'], [null, 'other'], ['Something new', 'other'],
  ] as const)('%s is %s', (format, form) => {
    expect(formOf(format)).toBe(form);
  });
});

describe('forms line up with the packs (3.80 G, after C)', () => {
  it('every pack format name C ships reads as its own form, and has structures', async () => {
    const { PACK_FORMATS } = await import('@/lib/os/kinds');
    for (const [id, name] of Object.entries(PACK_FORMATS)) {
      const form = formOf(name);
      expect(form, `${name} (${id})`).toBe(id);
      expect(structuresFor(form).length, name).toBeGreaterThan(0);
    }
  });
});
