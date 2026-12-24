import { describe, it, expect } from 'vitest';
import { proposeBoard } from './stripboard-proposal';
import type { StripScene } from './stripboard';
import { placeResolver } from '../film/places';

// D-3: the proposed board — one location per day, day before night,
// days filled to capacity. The numbers a 1st AD would sanity-check.
const sc = (n: number, location: string, tod: string, eighths: number): StripScene => ({
  id: `s${n}`, scene_number: n, heading: `${tod === 'NIGHT' ? 'INT' : 'INT'}. ${location} - ${tod}`,
  title: null, location, location_id: null, time_of_day: tod, est_duration: `${eighths}/8`, shoot_day: null,
});

describe('proposeBoard (D-3)', () => {
  it('a room kept as its own location is its own place, as on the board itself', () => {
    const placeOf = placeResolver([{ id: 'h', name: 'House' }, { id: 'k', name: 'House - Kitchen' }]);
    const days = proposeBoard(
      [sc(1, 'HOUSE - KITCHEN', 'DAY', 8), sc(2, 'STREET', 'DAY', 8), sc(3, 'HOUSE - BEDROOM', 'DAY', 8), sc(4, 'HOUSE - KITCHEN', 'DAY', 8)],
      56, placeOf,
    );
    expect(days[0].sceneIds).toEqual(['s1', 's4', 's2', 's3']);
    expect(days[0].locations).toEqual(['HOUSE - KITCHEN', 'STREET', 'HOUSE']);
  });

  it('location-major: a location’s scenes shoot together, small locations share a day', () => {
    const days = proposeBoard([sc(1, 'HOUSE', 'DAY', 8), sc(2, 'STREET', 'DAY', 8), sc(3, 'HOUSE', 'DAY', 8)]);
    expect(days).toHaveLength(1);
    expect(days[0].sceneIds).toEqual(['s1', 's3', 's2']);
    expect(days[0].locations).toEqual(['HOUSE', 'STREET']);
  });

  it('a day may run into the night, but day work after a night block is a new call', () => {
    const days = proposeBoard([sc(1, 'HOUSE', 'NIGHT', 8), sc(2, 'HOUSE', 'DAY', 8), sc(3, 'STREET', 'DAY', 8)]);
    expect(days).toHaveLength(2);
    expect(days[0]).toMatchObject({ night: true, sceneIds: ['s2', 's1'] });
    expect(days[1]).toMatchObject({ night: false, sceneIds: ['s3'] });
  });

  it('a location longer than a day splits across consecutive days at capacity', () => {
    const scenes = Array.from({ length: 8 }, (_, i) => sc(i + 1, 'HOUSE', 'DAY', 16)); // 128 eighths total
    const days = proposeBoard(scenes, 56);
    expect(days.map((d) => d.eighths)).toEqual([48, 48, 32]);
    expect(days.every((d) => d.locations.length === 1 && d.locations[0] === 'HOUSE')).toBe(true);
  });

  it('a single scene longer than a day stays whole and is flagged over', () => {
    const days = proposeBoard([sc(1, 'HOUSE', 'DAY', 80)], 56);
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({ eighths: 80, over: true });
  });

  it('locations keep first-appearance order; an empty script proposes nothing', () => {
    const days = proposeBoard([sc(5, 'BARN', 'DAY', 8), sc(2, 'ATTIC', 'DAY', 8)]);
    expect(days[0].locations).toEqual(['ATTIC', 'BARN']);
    expect(proposeBoard([])).toEqual([]);
  });

  it('rooms of one place shoot together and the day names the place', () => {
    const days = proposeBoard([sc(1, 'Mill - Office', 'DAY', 8), sc(2, 'FIELD', 'DAY', 8), sc(3, 'Mill - Loft', 'DAY', 8), sc(4, 'MILL', 'DAY', 8)]);
    expect(days).toHaveLength(1);
    expect(days[0].sceneIds).toEqual(['s1', 's3', 's4', 's2']);
    expect(days[0].locations).toEqual(['Mill', 'FIELD']);
  });
});
