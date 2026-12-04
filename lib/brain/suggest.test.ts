import { describe, it, expect } from 'vitest';
import { breakdownSuggestions, rankSuggestions, stripboardSuggestion, type BrainSuggestion } from './suggest';
import type { ProjectSuggestion } from '../breakdown/disperse';
import type { ProposedDay } from '../studio/stripboard-proposal';

// D-2: the suggestion lane — offers ranked by weight, dismissed never
// resurfaced, and the two dispersal producers speaking the lane's language.
const offer = (name: string, scenes: number, weight: number, reason: ProjectSuggestion['reason'] = 'mentioned'): ProjectSuggestion => ({
  name, categoryId: 'c1', reason, sceneIds: Array.from({ length: scenes }, (_, i) => `s${i}`), weight,
});
const day = (n: number, scenes: number, locations: string[]): ProposedDay => ({
  day: n, sceneIds: Array.from({ length: scenes }, (_, i) => `d${n}s${i}`), locations, eighths: scenes * 8, night: false, over: false,
});

describe('rankSuggestions', () => {
  const lane: BrainSuggestion[] = [
    { id: 'a', kind: 'breakdown', label: 'Tag A', weight: 3, place: { kind: 'hub' } },
    { id: 'b', kind: 'breakdown', label: 'Tag B', weight: 9, place: { kind: 'hub' } },
    { id: 'c', kind: 'breakdown', label: 'Tag C', weight: 9, place: { kind: 'hub' } },
  ];
  it('heaviest first, label breaks ties', () => {
    expect(rankSuggestions(lane).map((s) => s.id)).toEqual(['b', 'c', 'a']);
  });
  it('a dismissed suggestion never resurfaces', () => {
    expect(rankSuggestions(lane, { dismissed: new Set(['b']) }).map((s) => s.id)).toEqual(['c', 'a']);
  });
  it('the limit caps the lane', () => {
    expect(rankSuggestions(lane, { limit: 1 }).map((s) => s.id)).toEqual(['b']);
  });
});

describe('the producers', () => {
  it('breakdown offers carry their dispersal weight and the breakdown place', () => {
    const [s] = breakdownSuggestions([offer('Glass', 35, 35)]);
    expect(s).toMatchObject({ id: 'breakdown:glass', kind: 'breakdown', label: 'Tag Glass in 35 scenes', weight: 35 });
    expect(s.place).toEqual({ kind: 'studio', tab: 'production', view: 'breakdown' });
  });
  it('a detected offer says it is new; a mentioned one needs no why', () => {
    expect(breakdownSuggestions([offer('Ledger', 2, 1, 'detected')])[0].detail).toBe('New in the script');
    expect(breakdownSuggestions([offer('Glass', 2, 2)])[0].detail).toBeUndefined();
  });
  it('the board offer weighs every scene it places, so it outranks a single element', () => {
    const board = stripboardSuggestion([day(1, 30, ['HOUSE']), day(2, 12, ['STREET', 'HOUSE'])]);
    expect(board).toMatchObject({ id: 'stripboard:proposal', kind: 'stripboard', weight: 42 });
    expect(board!.label).toBe('A first board: 2 days');
    expect(board!.detail).toContain('42 scenes');
    expect(board!.detail).toContain('2 locations');
    const ranked = rankSuggestions([...breakdownSuggestions([offer('Glass', 35, 35)]), board!]);
    expect(ranked[0].kind).toBe('stripboard');
  });
  it('no days, no board offer', () => {
    expect(stripboardSuggestion([])).toBeNull();
  });
});
