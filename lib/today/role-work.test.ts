import { describe, expect, it } from 'vitest';
import { roleWork, type RoleWorkInput } from './role-work';

const base: RoleWorkInput = { project_id: 'p', scenes: [], sources: [], days: [], tasks: [], elements: [], post: [], changes: [], acked: new Set(), unconfirmedSheets: 0 };
const scene = (id: string, n: number) => ({ id, project_id: 'p', scene_number: n, heading: `INT. ROOM ${n} - DAY` });

describe('role work under a role card', () => {
  it('an actor sees their scenes, the next scheduled first, labelled with the character', () => {
    const w = roleWork({
      ...base,
      scenes: [scene('a', 1), scene('b', 2), scene('c', 3)],
      sources: [{ scene_id: 'a', why: 'as MAYA' }, { scene_id: 'b', why: 'as MAYA' }, { scene_id: 'c', why: 'as MAYA' }],
      days: [{ scene_id: 'c', day_number: 2, date: '2026-12-29' }, { scene_id: 'b', day_number: 1, date: '2026-12-27' }, { scene_id: 'a', day_number: 0, date: '2026-12-01' }],
    }, '2026-12-26');
    expect(w.scenes.map((s) => s.id)).toEqual(['b', 'c', 'a']);
    expect(w.scenes[0]).toMatchObject({ label: 'Sc 2 · INT. ROOM 2 - DAY', why: 'as MAYA', when: 'Day 1, 2026-12-27' });
    expect(w.scenes[2].when).toBeNull();
  });

  it('a gaffer owes only the elements still needed or sourcing, and an overdue task comes first', () => {
    const w = roleWork({
      ...base,
      elements: [{ id: 'e1', name: 'Tungsten kit', status: 'needed' }, { id: 'e2', name: 'Haze', status: 'ready' }, { id: 'e3', name: 'Dimmer', status: 'sourcing' }],
      tasks: [{ id: 't1', title: 'Order gels', due_date: '2026-12-24' }],
    }, '2026-12-26');
    expect(w.owe.map((o) => o.id)).toEqual(['t1', 'e1', 'e3']);
    expect(w.owe[0]).toMatchObject({ overdue: true, due: 'Overdue · 2 days' });
  });

  it('an editor sees post items and only the unacknowledged plan changes that touch their scenes', () => {
    const w = roleWork({
      ...base,
      scenes: [scene('a', 1)],
      sources: [{ scene_id: 'a', why: 'named in a record' }],
      post: [{ id: 'po', label: 'Conform reel 2' }],
      changes: [{ id: 'c1', title: 'Scene 1 moves to night', scene_ids: ['a'] }, { id: 'c2', title: 'Scene 9 cut', scene_ids: ['z'] }, { id: 'c3', title: 'Seen', scene_ids: ['a'] }],
      acked: new Set(['c3']),
      unconfirmedSheets: 2,
    }, '2026-12-26');
    expect(w.owe.map((o) => o.id)).toEqual(['po', 'c1']);
    expect(w.sheetsToConfirm).toBe(2);
  });

  it('caps each list at five and counts the rest', () => {
    const scenes = Array.from({ length: 7 }, (_, i) => scene(`s${i}`, i + 1));
    const w = roleWork({
      ...base, scenes, sources: scenes.map((s) => ({ scene_id: s.id, why: 'your element' })),
      post: Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, label: `Item ${i}` })),
    }, '2026-12-26');
    expect(w.scenes).toHaveLength(5);
    expect(w.moreScenes).toBe(2);
    expect(w.owe).toHaveLength(5);
    expect(w.moreOwe).toBe(1);
  });

  it('a role card with nothing owed and no scenes has empty lists', () => {
    expect(roleWork(base, '2026-12-26')).toEqual({ scenes: [], moreScenes: 0, owe: [], moreOwe: 0, sheetsToConfirm: 0 });
  });
});
