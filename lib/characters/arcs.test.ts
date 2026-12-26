import { describe, it, expect } from 'vitest';
import { beatsFor, clean, matchSceneRef, moveBeat, nextPosition, relationshipsOf, type ArcBeat, type NamedRelationship } from './arcs';

const beat = (id: string, character_id: string, position: number, created_at = '2026-01-01'): ArcBeat => ({ id, character_id, project_id: 'p', position, label: id, note: null, scene_ref: null, scene_id: null, created_by: null, created_at, updated_at: created_at });

describe('arc beats', () => {
  it('orders one character beats by position, then creation, and ignores the others', () => {
    const all = [beat('c', 'M', 1), beat('a', 'M', 0), beat('x', 'L', 0), beat('b', 'M', 1, '2026-01-02')];
    expect(beatsFor(all, 'M').map((b) => b.id)).toEqual(['a', 'c', 'b']);
  });
  it('puts a new beat after the last, from 0', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([beat('a', 'M', 0), beat('b', 'M', 4)])).toBe(5);
  });
  it('swaps neighbours and does nothing at the edges', () => {
    const o = [beat('a', 'M', 0), beat('b', 'M', 1), beat('c', 'M', 2)];
    expect(moveBeat(o, 'b', -1)).toEqual([['b', 0], ['a', 1]]);
    expect(moveBeat(o, 'a', -1)).toEqual([]);
    expect(moveBeat(o, 'c', 1)).toEqual([]);
    expect(moveBeat(o, 'nope', 1)).toEqual([]);
  });
  it('trades the positions the beats hold, so gaps after a delete do not collide', () => {
    const o = [beat('a', 'M', 0), beat('b', 'M', 3), beat('c', 'M', 7)];
    expect(moveBeat(o, 'c', -1)).toEqual([['c', 3], ['b', 7]]);
  });
  it('renumbers when two beats hold the same position', () => {
    const o = [beat('a', 'M', 0), beat('b', 'M', 1, '2026-01-01'), beat('c', 'M', 1, '2026-01-02')];
    expect(moveBeat(o, 'c', -1)).toEqual([['b', 2]]);
  });
  it('renumbers when a third beat shares a position with one of the pair', () => {
    // shown a, c, b; a=0, c=1, b=1. Moving a down must not leave a tied with b.
    const o = [beat('a', 'M', 0, '2026-01-03'), beat('c', 'M', 1, '2026-01-01'), beat('b', 'M', 1, '2026-01-02')];
    expect(moveBeat(o, 'a', 1)).toEqual([['c', 0], ['a', 1], ['b', 2]]);
  });
  it('trims, blanks to null and cuts to length', () => {
    expect(clean('  ', 10)).toBeNull();
    expect(clean(' abcdef ', 3)).toBe('abc');
  });
});

describe('named relationships', () => {
  const rel = (id: string, character_id: string, other_id: string): NamedRelationship => ({ id, character_id, other_id, project_id: 'p', kind: 'Rival', note: null, created_by: null, created_at: '' });
  it('lists those that touch a character from either side', () => {
    const r = [rel('1', 'M', 'L'), rel('2', 'R', 'M'), rel('3', 'R', 'L')];
    expect(relationshipsOf(r, 'M').map((x) => [x.rel.id, x.otherId, x.outgoing])).toEqual([['1', 'L', true], ['2', 'R', false]]);
  });
});

describe('matchSceneRef', () => {
  const scenes = [
    { id: 'a', scene_label: null, scene_number: 3 },
    { id: 'b', scene_label: '4A', scene_number: 4 },
    { id: 'c', scene_label: null, scene_number: 7 },
    { id: 'd', scene_label: null, scene_number: 7 },
  ];
  it('links a reference that names exactly one scene, by label or number', () => {
    expect(matchSceneRef(scenes, '3')).toBe('a');
    expect(matchSceneRef(scenes, ' 4A ')).toBe('b');
  });
  it('leaves a repeated number, an unknown name and an empty reference unlinked', () => {
    expect(matchSceneRef(scenes, '7')).toBeNull();
    expect(matchSceneRef(scenes, '99')).toBeNull();
    expect(matchSceneRef(scenes, '')).toBeNull();
    expect(matchSceneRef(scenes, null)).toBeNull();
  });
});
