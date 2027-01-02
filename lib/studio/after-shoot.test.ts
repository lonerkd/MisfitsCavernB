import { describe, expect, it } from 'vitest';
import { afterShoot, type SpotRow } from './after-shoot';

const spot = (over: Partial<SpotRow>): SpotRow => ({ id: 's', project_id: 'p', character_id: 'maya', scene: '4', tc: '00:01:00', kind: 'ADR', note: 'Line 2 is buried', status: 'to spot', ...over });
const sheets = [
  { id: 'd1', project_id: 'p', shoot_date: '2026-12-01', scene_ids: ['sc1'] },
  { id: 'd2', project_id: 'p', shoot_date: '2026-12-05', scene_ids: ['sc2'] },
];

describe('after the shoot', () => {
  it('lists the open ADR and walla lines for a character the person plays', () => {
    const out = afterShoot({
      castings: [{ project_id: 'p', character_id: 'maya' }],
      spots: [spot({ id: 'a' }), spot({ id: 'w', kind: 'walla' }), spot({ id: 'done', status: 'approved' }), spot({ id: 'fx', kind: 'effect' }), spot({ id: 'other', character_id: 'leo' })],
      sheets, today: '2026-12-20',
    });
    expect(out).toHaveLength(1);
    expect(out[0].adr.map((s) => s.id)).toEqual(['a', 'w']);
    expect(out[0].clear).toBe(false);
  });

  it('says nothing is asked once the shoot is over and every line is approved', () => {
    const out = afterShoot({ castings: [{ project_id: 'p', character_id: 'maya' }], spots: [spot({ status: 'approved' })], sheets, today: '2026-12-20' });
    expect(out).toEqual([{ project_id: 'p', adr: [], pickup: null, clear: true }]);
  });

  it('shows nothing while the shoot is still on and nothing is asked', () => {
    expect(afterShoot({ castings: [{ project_id: 'p', character_id: 'maya' }], spots: [], sheets, today: '2026-12-03' })).toEqual([]);
  });

  it('names a coming pickup day that holds one of the person’s scenes', () => {
    const out = afterShoot({
      castings: [{ project_id: 'p', character_id: 'maya' }], spots: [],
      sheets: [...sheets, { id: 'pk', project_id: 'p', shoot_date: '2026-12-28', scene_ids: ['sc2'] }],
      today: '2026-12-20', principalEnd: new Map([['p', '2026-12-05']]), myScenes: new Map([['p', new Set(['sc2'])]]),
    });
    expect(out[0].pickup).toEqual({ date: '2026-12-28', sheet_id: 'pk' });
    expect(out[0].clear).toBe(false);
  });

  it('ignores projects the person plays no role on', () => {
    expect(afterShoot({ castings: [], spots: [spot({})], sheets, today: '2026-12-20' })).toEqual([]);
  });
});

describe('after the shoot, with pickup days marked on the call sheet', () => {
  const cast = [{ project_id: 'p', character_id: 'maya' }];
  it('ends the principal shoot on the last unmarked day and names the marked day that calls the person', () => {
    const out = afterShoot({
      castings: cast, spots: [], today: '2026-12-20',
      sheets: [...sheets, { id: 'pk', project_id: 'p', shoot_date: '2026-12-28', pickup: true }],
      calledOn: new Set(['pk']),
    });
    expect(out).toEqual([{ project_id: 'p', adr: [], pickup: { date: '2026-12-28', sheet_id: 'pk' }, clear: false }]);
  });
  it('leaves out a marked day that does not call the person, so the shoot reads as over', () => {
    const out = afterShoot({
      castings: cast, spots: [], today: '2026-12-20',
      sheets: [...sheets, { id: 'pk', project_id: 'p', shoot_date: '2026-12-28', pickup: true }],
      calledOn: new Set(['d2']),
    });
    expect(out).toEqual([{ project_id: 'p', adr: [], pickup: null, clear: true }]);
  });
  it('forgets a marked day once it has passed', () => {
    const out = afterShoot({
      castings: cast, spots: [], today: '2026-12-30',
      sheets: [...sheets, { id: 'pk', project_id: 'p', shoot_date: '2026-12-28', pickup: true }],
      calledOn: new Set(['pk']),
    });
    expect(out[0].pickup).toBeNull();
  });
});
