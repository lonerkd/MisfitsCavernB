import { describe, expect, it } from 'vitest';
import { addDuet, duetLabel, readDuets, readLoadout, removeDuet, stagePreset, togglePin, writeDuets, writeLoadout } from './loadouts';
import { MAP_PLACES, stageGlow } from './places';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

describe('loadout pins', () => {
  it('pins in order, unpins, and never reorders the rest', () => {
    let list = togglePin([], 'script');
    list = togglePin(list, 'schedule');
    list = togglePin(list, 'money');
    expect(list).toEqual(['script', 'schedule', 'money']);
    expect(togglePin(list, 'schedule')).toEqual(['script', 'money']);
  });

  it('caps the hot set and refuses unknown places', () => {
    const full = ['script', 'schedule', 'money', 'cast', 'crew', 'colour'];
    expect(togglePin(full, 'titles')).toHaveLength(6);
    expect(togglePin([], 'not-a-place')).toEqual([]);
  });

  it('round-trips through device storage, dropping junk', () => {
    const s = mem();
    writeLoadout(['script', 'bogus', 'script', 'money'], s);
    expect(readLoadout(s)).toEqual(['script', 'money']);
    s.setItem('mc_place_loadout', 'not json');
    expect(readLoadout(s)).toEqual([]);
  });
});

describe('duets', () => {
  it('saves a pair once, unordered, newest first, capped', () => {
    let list = addDuet([], 'script', 'breakdown');
    list = addDuet(list, 'breakdown', 'script');
    expect(list).toHaveLength(1);
    list = addDuet(list, 'schedule', 'money');
    expect(list[0]).toEqual({ a: 'schedule', b: 'money' });
    expect(addDuet(list, 'script', 'script')).toHaveLength(2);
  });

  it('removes either order and labels in words', () => {
    const list = addDuet([], 'script', 'breakdown');
    expect(duetLabel(list[0])).toContain(' + ');
    expect(removeDuet(list, 'breakdown', 'script')).toEqual([]);
  });

  it('round-trips through device storage, dropping junk', () => {
    const s = mem();
    writeDuets([{ a: 'script', b: 'breakdown' }, { a: 'x', b: 'y' }], s);
    expect(readDuets(s)).toEqual([{ a: 'script', b: 'breakdown' }]);
  });
});

describe('stage presets (3.69)', () => {
  it("gives the stage's places in the Map's order, capped, and nothing for an unknown stage", () => {
    const shoot = stagePreset('shoot');
    expect(shoot.length).toBeGreaterThan(0);
    expect(shoot.length).toBeLessThanOrEqual(6);
    expect(shoot.every((id) => stageGlow('shoot').has(id))).toBe(true);
    const order = MAP_PLACES.map((p) => p.id);
    expect([...shoot].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(shoot);
    expect(stagePreset('release')).toEqual(MAP_PLACES.filter((p) => stageGlow('release').has(p.id)).map((p) => p.id).slice(0, 6));
    expect(stagePreset('nope')).toEqual([]);
    expect(stagePreset(null)).toEqual([]);
    expect(stagePreset('writing', 2)).toHaveLength(Math.min(2, stageGlow('writing').size));
  });
});
