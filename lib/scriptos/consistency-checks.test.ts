import { describe, it, expect } from 'vitest';
import { checkConsistency, type ConsistencyScene } from './consistency-checks';

const sc = (id: string, n: string, location: string, characters: string[], extra: Partial<ConsistencyScene> = {}): ConsistencyScene => ({
  id, sceneNumber: n, location, characters, ...extra,
});
const scenes = [sc('a', '1', 'INT. DOCK OFFICE - NIGHT'.replace(' - NIGHT', ''), ['MAYA', 'LUIS']), sc('b', '2', 'EXT. FERRY', ['Maya'])];
const rules = (f: { rule: string }[]) => f.map((x) => x.rule);

describe('checkConsistency', () => {
  it('claims nothing when only the script is read', () => {
    expect(checkConsistency({ scenes })).toEqual([]);
  });
  it('flags a cast member who is in no scene, matching names loosely', () => {
    const f = checkConsistency({ scenes, cast: ['Maya', 'Luis', 'Dr. Smith'] });
    expect(rules(f)).toEqual(['cast-without-scene']);
    expect(f[0].message).toContain('Dr. Smith');
    expect(checkConsistency({ scenes, cast: ['maya', 'LUIS'] })).toEqual([]);
  });
  it('flags a place the Locations tool lacks, once, ignoring INT/EXT and counting a room as its place', () => {
    const f = checkConsistency({ scenes, locations: ['Dock Office'] });
    expect(rules(f)).toEqual(['location-not-in-tool']);
    expect(f[0].scene).toBe(1);
    const rooms = [sc('a', '1', 'INT. DOCK OFFICE - HARBOR TOWN', []), sc('b', '2', 'INT. DOCK OFFICE - HARBOR TOWN', [])];
    expect(checkConsistency({ scenes: rooms, locations: ['Dock Office'] })).toEqual([]);
    expect(checkConsistency({ scenes: [...rooms, sc('c', '3', 'EXT. QUARRY', []), sc('d', '4', 'INT. QUARRY', [])], locations: ['Dock Office'] })).toHaveLength(1);
  });
  it('says nothing about places when the tool was not read', () => {
    expect(checkConsistency({ scenes, locations: null })).toEqual([]);
  });
  it('flags a shoot day that schedules a cut scene', () => {
    const f = checkConsistency({ scenes, shootDays: [{ day: 2, sceneIds: ['a', 'gone'] }] });
    expect(rules(f)).toEqual(['scheduled-scene-cut']);
    expect(f[0].id).toBe('scheduled-scene-cut:2:gone');
  });
  it('flags a story day that drops back inside one layer, not across layers', () => {
    const run = (extra: (i: number) => Partial<ConsistencyScene>) =>
      checkConsistency({ scenes: [3, 2].map((d, i) => sc(`s${i}`, String(i + 1), '', [], { storyDay: d, ...extra(i) })) });
    expect(rules(run(() => ({})))).toEqual(['story-day-order']);
    expect(run((i) => ({ frame: i ? 'PART TWO' : 'PART ONE' }))).toEqual([]);
    expect(checkConsistency({ scenes: [sc('x', '1', '', [], { storyDay: null }), sc('y', '2', '', [], { storyDay: 1 })] })).toEqual([]);
  });
  it('ids are stable, so a dismissal survives', () => {
    const a = checkConsistency({ scenes, cast: ['Zed'] });
    const b = checkConsistency({ scenes: [...scenes], cast: ['ZED'] });
    expect(a[0].id).toBe(b[0].id);
  });
});
