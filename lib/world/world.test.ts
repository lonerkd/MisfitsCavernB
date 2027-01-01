import { describe, it, expect } from 'vitest';
import { emptyWorld, addLocation, worldSummary } from './world';

describe('world', () => {
  it('empty', () => {
    const w = emptyWorld('p1');
    expect(w.locations).toHaveLength(0);
  });
  it('add location immutable', () => {
    const w = emptyWorld('p1');
    const w2 = addLocation(w, { id: '1', name: 'Cave', description: '', mood: '' });
    expect(w2.locations).toHaveLength(1);
    expect(w.locations).toHaveLength(0);
  });
});

describe('worldSummary (the World tool header)', () => {
  it('names what is written, in plain counts, and says so when nothing is', () => {
    const w = emptyWorld('p');
    expect(worldSummary(w)).toBe('Nothing written yet');
    expect(worldSummary({ ...w, locations: [{}, {}] as never, rules: [{}] as never })).toBe('2 places · 1 rule');
    expect(worldSummary({ ...w, lore: [{}] as never, timeline: [{}, {}] as never })).toBe('1 lore entry · 2 timeline events');
  });
});
