import { describe, expect, it } from 'vitest';
import { unitGaps } from './units';
import { projectNeeds } from './needs';

const item = (id: string, kind: string, label: string, fields = {}) => ({ id, kind, label, fields });

describe('unit gaps', () => {
  it('names, per kind, how many units lack an answer and the first one that does', () => {
    const gaps = unitGaps('Podcast', {}, [], [item('a', 'episode', 'Pilot', { status: 'Recorded', number: 1, air_date: '2026-01-01' }), item('b', 'episode', 'Second', { status: 'Idea' })]);
    expect(gaps).toEqual([{ kind: 'episode', plural: 'Episodes', open: 1, total: 2, next: { unit: 'Second', field: 'Number' } }]);
  });
  it('says nothing when every unit is answered or the kind declares no questions', () => {
    expect(unitGaps('Podcast', {}, [], [item('a', 'episode', 'Pilot', { status: 'Idea', number: 1, air_date: '2026-01-01' })])).toEqual([]);
    expect(unitGaps('Podcast', {}, [], [item('a', 'mystery', 'X')])).toEqual([]);
  });
});

describe('the unit need', () => {
  it('surfaces one need per kind, in the brief domain, read as "the things the project keeps"', () => {
    const r = projectNeeds([], { cast: new Set(), castOf: () => [], elementsByScene: new Map(), shotsByScene: new Map(), refsByScene: new Map(), units: [{ kind: 'episode', plural: 'Episodes', open: 1, total: 2, next: { unit: 'Second', field: 'Number' } }] } as never);
    const n = r.needs.find((x) => x.id === 'units:episode');
    expect(n).toMatchObject({ domain: 'brief', rule: 'units.answers', count: 1 });
    expect(n?.detail).toContain('Second needs Number');
  });
});

describe('unit gaps by role', () => {
  const items = [{ id: 'g', kind: 'guest', label: 'Dana', fields: {} }];
  const formats: never[] = [];
  it('a viewer whose department does not own the kind does not see its gaps; the owner and the owning department do', () => {
    const base = unitGaps('Podcast', {}, formats, items);
    expect(base.length).toBeGreaterThan(0);
    expect(unitGaps('Podcast', {}, formats, items, 'production')).toEqual(base);
    expect(unitGaps('Podcast', {}, formats, items, 'sound')).toEqual([]);
    expect(unitGaps('Podcast', {}, formats, items, 'other')).toEqual(base);
    expect(unitGaps('Podcast', {}, formats, items, null)).toEqual(base);
  });
});

describe('departments a format names', () => {
  it('override the built-in table', () => {
    const items = [{ id: 'g', kind: 'guest', label: 'Dana', fields: {} }];
    const formats = [{ name: 'Podcast', kinds: [{ kind: 'guest', label: 'Guest', plural: 'Guests', departments: ['sound' as const], fields: [{ key: 'about', label: 'Who', type: 'text' as const }] }] }] as never;
    expect(unitGaps('Podcast', {}, formats, items, 'sound')).toHaveLength(1);
    expect(unitGaps('Podcast', {}, formats, items, 'production')).toEqual([]);
  });
});
