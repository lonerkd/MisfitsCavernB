import { describe, expect, it } from 'vitest';
import { ADJACENT, MAP_COLUMNS, MAP_PLACES, currentPlaceId, placeCellHref, placeMatches, previousPlace, pushMru, readMru, recordPlace } from './places';
import { PRODUCTION_VIEWS } from '@/lib/os/progress';

describe('the Map places', () => {
  it('gives every Production view exactly one home cell (wrap folds into reports)', () => {
    const ids = MAP_PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const v of PRODUCTION_VIEWS) {
      if (v === 'wrap') continue;
      expect(ids, v).toContain(v);
    }
    expect(ids).not.toContain('wrap');
  });

  it('keeps columns in pipeline order with no column taller than the Post column', () => {
    expect(MAP_COLUMNS.map((c) => c.id)).toEqual([
      'project', 'write', 'library', 'prep-plan', 'prep-places', 'prep-departments',
      'shoot-day', 'shoot-logs', 'office', 'post',
    ]);
    for (const c of MAP_COLUMNS) expect(c.places.length).toBeLessThanOrEqual(9);
  });

  it('resolves hrefs through the Studio address rules', () => {
    const byId = Object.fromEntries(MAP_PLACES.map((p) => [p.id, p]));
    expect(placeCellHref(byId.breakdown, 'p1')).toBe('/studio?tab=production&view=breakdown&project=p1');
    expect(placeCellHref(byId.characters, 'p1')).toBe('/studio?tab=story&section=characters&project=p1');
    expect(placeCellHref(byId.vfx, 'p1')).toBe('/studio?tab=post&view=vfx&project=p1');
    expect(placeCellHref(byId.schedule, 'p1')).toBe('/studio?tab=production&view=schedule&project=p1');
    expect(placeCellHref(byId.hub, 'p1')).toBe('/projects/p1');
    expect(placeCellHref(byId.hub, null)).toBe('/projects');
    expect(placeCellHref(byId.script, null)).toBe('/editor');
  });

  it('knows which cell you are standing in', () => {
    expect(currentPlaceId('/editor', '')).toBe('script');
    expect(currentPlaceId('/studio', '?tab=production&view=money')).toBe('money');
    expect(currentPlaceId('/studio', '?tab=story&section=breakdown')).toBe('breakdown');
    expect(currentPlaceId('/studio', '?tab=production&view=breakdown')).toBe('breakdown');
    expect(currentPlaceId('/studio', '?tab=story&section=characters')).toBe('characters');
    expect(currentPlaceId('/studio', '?tab=story&view=world')).toBe('world');
    expect(currentPlaceId('/studio', '?tab=library&section=boards')).toBe('boards');
    expect(currentPlaceId('/studio', '?tab=library')).toBe('references');
    expect(currentPlaceId('/studio', '?tab=post&view=colour')).toBe('colour');
    expect(currentPlaceId('/studio', '?tab=post&section=paper')).toBe('paper');
    expect(currentPlaceId('/studio', '')).toBe('overview');
    expect(currentPlaceId('/projects/abc', '')).toBe('hub');
    expect(currentPlaceId('/settings', '')).toBeNull();
  });

  it('Characters is its own cell in Write, beside Story and Scenes (owner, 2026-12-11)', () => {
    const write = MAP_COLUMNS.find((c) => c.id === 'write')!;
    expect(write.places.map((p) => p.id)).toEqual(['script', 'story', 'characters', 'scenes', 'world', 'revisions', 'director']);
  });

  it('adjacency only names real places', () => {
    const ids = new Set(MAP_PLACES.map((p) => p.id));
    for (const [from, tos] of Object.entries(ADJACENT)) {
      expect(ids.has(from), from).toBe(true);
      for (const to of tos) expect(ids.has(to), `${from}->${to}`).toBe(true);
    }
  });
});

describe('the bounce ring', () => {
  it('pushes to front, dedupes, caps', () => {
    expect(pushMru(['a', 'b'], 'b')).toEqual(['b', 'a']);
    expect(pushMru(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
  });

  it('records and reads back only real places', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    recordPlace('script', storage);
    recordPlace('breakdown', storage);
    recordPlace('not-a-place', storage);
    expect(readMru(storage)).toEqual(['breakdown', 'script']);
    expect(previousPlace(readMru(storage), 'breakdown')).toBe('script');
    expect(previousPlace([], 'script')).toBeNull();
  });
});

describe('type-to-filter', () => {
  it('matches label, alias and id; empty matches all', () => {
    const schedule = MAP_PLACES.find((p) => p.id === 'schedule')!;
    expect(placeMatches(schedule, '')).toBe(true);
    expect(placeMatches(schedule, 'sched')).toBe(true);
    expect(placeMatches(schedule, 'strip')).toBe(false);
    const characters = MAP_PLACES.find((p) => p.id === 'characters')!;
    expect(placeMatches(characters, 'bible')).toBe(true);
    const sound = MAP_PLACES.find((p) => p.id === 'soundtrack')!;
    expect(placeMatches(sound, 'spotify')).toBe(true);
  });
});

describe('stage glow (Run D D7)', () => {
  it('an idea glows Write and Library; a shoot glows Shoot and Logs', async () => {
    const { stageGlow } = await import('./places');
    expect(stageGlow('spark').has('story')).toBe(true);
    expect(stageGlow('spark').has('boards')).toBe(true);
    expect(stageGlow('spark').has('onset')).toBe(false);
    expect(stageGlow('shoot').has('onset')).toBe(true);
    expect(stageGlow('shoot').has('scriptsup')).toBe(true);
    expect(stageGlow('shoot').has('story')).toBe(false);
    expect(stageGlow('selling').has('share')).toBe(true);
    expect(stageGlow(null).size).toBe(0);
    expect(stageGlow('nonsense').size).toBe(0);
  });
});
