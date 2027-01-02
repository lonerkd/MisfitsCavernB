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
  it('flags a cut scene that is still on a shoot day, and only that', () => {
    const st = (id: string, n: number, extra = {}) => ({ id, scene_number: n, omitted: false, shoot_day: null, story_day: null, ...extra });
    const f = checkConsistency({ scenes, stored: [st('a', 1, { omitted: true, shoot_day: 2 }), st('b', 2, { omitted: true }), st('c', 3, { shoot_day: 1 })] });
    expect(rules(f)).toEqual(['cut-scene-scheduled']);
    expect(f[0].message).toContain('Scene 1');
  });
  it('flags a present-line scene that goes back a story day, but not a flashback or a cut scene', () => {
    const st = (id: string, n: number, story_day: number | null, extra = {}) => ({ id, scene_number: n, ordinal: n, omitted: false, shoot_day: null, story_day, ...extra });
    const f = checkConsistency({ scenes, stored: [st('a', 1, 3), st('b', 2, 1, { story_layer: 'Flashback' }), st('c', 3, 2, { omitted: true }), st('d', 4, 2), st('e', 5, 4)] });
    expect(rules(f)).toEqual(['story-days-backwards']);
    expect(f[0].message).toContain('Scene 4');
    expect(checkConsistency({ scenes, stored: [st('a', 1, 1), st('b', 2, null), st('c', 3, 1), st('d', 4, 2)] })).toEqual([]);
  });
  it('says nothing about the schedule or the story days when the stored scenes were not read', () => {
    expect(checkConsistency({ scenes, stored: null })).toEqual([]);
  });
  it('ids are stable, so a dismissal survives', () => {
    const a = checkConsistency({ scenes, cast: ['Zed'] });
    const b = checkConsistency({ scenes: [...scenes], cast: ['ZED'] });
    expect(a[0].id).toBe(b[0].id);
  });
});
