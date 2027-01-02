import { describe, expect, it } from 'vitest';
import {
  boardLines, branchName, branchSeed, branchesOf, cardKind, clampGroup, foldPlan, frameAround, groupAt, moveFrameTree, parentBoardFor, moveGroup, nestedFrames, nodeOf, placeCandidates, trailOf,
  type CardRow,
} from './canvas';

const card = (o: Partial<CardRow> & { id: string }): CardRow => ({ board_id: 'b', x: 5, y: 5, w: 24, z: 0, media_id: null, note: null, entity_id: null, person_id: null, group_id: null, ...o });

describe('what a card holds', () => {
  it('is one of four things', () => {
    expect(cardKind(card({ id: '1', note: 'hi' }))).toBe('note');
    expect(cardKind(card({ id: '2', media_id: 'm' }))).toBe('media');
    expect(cardKind(card({ id: '3', entity_id: 'e' }))).toBe('thing');
    expect(cardKind(card({ id: '4', person_id: 'p' }))).toBe('person');
  });
  it('a library item and a thing are graph nodes; a note and a person are not', () => {
    expect(nodeOf(card({ id: '1', media_id: 'm' }))).toBe('m');
    expect(nodeOf(card({ id: '2', entity_id: 'e' }))).toBe('e');
    expect(nodeOf(card({ id: '3', note: 'x' }))).toBeNull();
    expect(nodeOf(card({ id: '4', person_id: 'p' }))).toBeNull();
  });
});

describe('the lines a board draws', () => {
  const cards = [card({ id: 'c1', entity_id: 'scene' }), card({ id: 'c2', entity_id: 'maya' }), card({ id: 'c3', media_id: 'photo' }), card({ id: 'c4', note: 'n' })];
  it('draws a link whose two ends are on the board, whichever kind it is', () => {
    const lines = boardLines(cards, [
      { id: 'l1', from_entity: 'scene', to_entity: 'maya', kind: 'about' },
      { id: 'l2', from_entity: 'photo', to_entity: 'maya', kind: 'mentions' },
      { id: 'l3', from_entity: 'scene', to_entity: 'elsewhere', kind: 'about' },
    ]);
    expect(lines).toEqual([
      { linkId: 'l1', from: 'c1', to: 'c2', kind: 'about' },
      { linkId: 'l2', from: 'c3', to: 'c2', kind: 'mentions' },
    ]);
  });
  it('draws one line for two links between the same pair', () => {
    const lines = boardLines(cards, [
      { id: 'b', from_entity: 'maya', to_entity: 'scene', kind: 'mentions' },
      { id: 'a', from_entity: 'scene', to_entity: 'maya', kind: 'about' },
    ]);
    expect(lines.map((l) => l.linkId)).toEqual(['a']);
  });
});

describe('frames', () => {
  const groups = [
    { id: 'big', board_id: 'b', label: 'Act one', x: 0, y: 0, w: 60, h: 60 },
    { id: 'small', board_id: 'b', label: 'Opening', x: 10, y: 10, w: 20, h: 20 },
  ];
  it('a card lands in the smallest frame under its centre', () => {
    expect(groupAt({ x: 15, y: 15 }, groups)?.id).toBe('small');
    expect(groupAt({ x: 50, y: 50 }, groups)?.id).toBe('big');
    expect(groupAt({ x: 90, y: 90 }, groups)).toBeNull();
  });
  it('a frame stays on the board', () => {
    expect(clampGroup({ x: 90, y: -5, w: 30, h: 200 })).toEqual({ x: 70, y: 0, w: 30, h: 100 });
  });
  it('moving a frame moves its cards by the same amount, and both stop at the edge', () => {
    const moved = moveGroup(groups[1], [card({ id: 'c', x: 12, y: 12, w: 10 })], 100, 5);
    expect(moved.group).toEqual({ x: 80, y: 15 });
    expect(moved.cards).toEqual([{ id: 'c', x: 82, y: 17 }]);
  });
  it('a frame drawn inside another is nested in it, at any depth', () => {
    const deep = [...groups, { id: 'tiny', board_id: 'b', label: 'Shot', x: 12, y: 12, w: 5, h: 5 }, { id: 'apart', board_id: 'b', label: 'Elsewhere', x: 70, y: 70, w: 10, h: 10 }];
    expect(nestedFrames(deep[0], deep).map((g) => g.id).sort()).toEqual(['small', 'tiny']);
    expect(nestedFrames(deep[1], deep).map((g) => g.id)).toEqual(['tiny']);
    expect(nestedFrames(deep[3], deep)).toEqual([]);
  });
  it('moving the outer frame carries the inner frame and the cards of both', () => {
    const cards = [card({ id: 'out', x: 40, y: 40, w: 10, group_id: 'big' }), card({ id: 'in', x: 12, y: 12, w: 10, group_id: 'small' }), card({ id: 'free', x: 80, y: 80, w: 10 })];
    const moved = moveFrameTree(groups[0], groups, cards, 10, 5);
    expect(moved.group).toEqual({ x: 10, y: 5 });
    expect(moved.nested).toEqual([{ id: 'small', x: 20, y: 15 }]);
    expect(moved.cards).toEqual([{ id: 'out', x: 50, y: 45 }, { id: 'in', x: 22, y: 17 }]);
  });
  it('a new frame wraps the cards it is drawn around', () => {
    expect(frameAround([{ x: 10, y: 20, w: 10 }, { x: 30, y: 25, w: 10 }])).toEqual({ x: 8, y: 14, w: 34, h: 23 });
    expect(frameAround([])).toEqual({ x: 5, y: 5, w: 40, h: 30 });
  });
});

describe('placing things', () => {
  const entities = [
    { id: 's1', kind: 'scene', label: '1. INT. KITCHEN - NIGHT' },
    { id: 't1', kind: 'track', label: 'Night drive' },
    { id: 'm1', kind: 'media', label: 'Photo' },
    { id: 'c1', kind: 'character', label: 'Maya' },
  ];
  it('offers everything but the library and what is already there, matching every word', () => {
    expect(placeCandidates(entities, new Set(['c1']), '').map((e) => e.id)).toEqual(['s1', 't1']);
    expect(placeCandidates(entities, new Set(), 'night').map((e) => e.id)).toEqual(['s1', 't1']);
    expect(placeCandidates(entities, new Set(), 'track night').map((e) => e.id)).toEqual(['t1']);
  });
});

describe('branching from a thing', () => {
  const entities = [{ id: 'o', kind: 'character', label: 'Maya' }, { id: 'a', kind: 'scene', label: '1' }, { id: 'm', kind: 'media', label: 'Photo' }];
  it('puts the thing in the middle and what it links to around it', () => {
    const seed = branchSeed('o', [
      { id: 'l1', from_entity: 'o', to_entity: 'a', kind: 'about' },
      { id: 'l2', from_entity: 'm', to_entity: 'o', kind: 'about' },
      { id: 'l3', from_entity: 'a', to_entity: 'gone', kind: 'about' },
    ], entities);
    expect(seed.map((c) => [c.entity_id, c.media_id])).toEqual([['o', null], ['a', null], [null, 'm']]);
    expect(seed[0].x).toBe(38);
    for (const c of seed) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(100);
      expect(c.y).toBeGreaterThanOrEqual(0);
    }
  });
  it('names the branch after its thing, within the limit', () => {
    expect(branchName('Maya')).toBe('Maya: a branch');
    expect(branchName('x'.repeat(200)).length).toBe(120);
    expect(branchName('  ')).toBe('Untitled: a branch');
  });
});

describe('the trail and the branches', () => {
  const boards = [
    { id: 'root', name: 'Root', parent_board_id: null, created_at: '1' },
    { id: 'mid', name: 'Mid', parent_board_id: 'root', created_at: '2' },
    { id: 'leaf', name: 'Leaf', parent_board_id: 'mid', created_at: '3' },
    { id: 'old', name: 'Old', parent_board_id: 'root', created_at: '4', folded_at: '5' },
  ];
  it('walks back to where it started', () => {
    expect(trailOf(boards[2], boards).map((b) => b.id)).toEqual(['root', 'mid', 'leaf']);
  });
  it('stops on a loop', () => {
    const loop = [{ id: 'a', name: 'A', parent_board_id: 'b' }, { id: 'b', name: 'B', parent_board_id: 'a' }];
    expect(trailOf(loop[0], loop).map((b) => b.id)).toEqual(['b', 'a']);
  });
  it('lists open branches before folded ones', () => {
    expect(branchesOf('root', boards).map((b) => b.id)).toEqual(['mid', 'old']);
  });
});

describe('folding a branch back in', () => {
  it('adds only what the parent does not have, in free spots, on top', () => {
    const parent = [card({ id: 'p1', entity_id: 'maya', x: 3, y: 3, w: 24, z: 4 }), card({ id: 'p2', note: 'Warm light' })];
    const branch = [
      card({ id: 'b1', entity_id: 'maya' }),
      card({ id: 'b2', note: ' Warm light ' }),
      card({ id: 'b3', entity_id: 'kitchen', w: 60 }),
      card({ id: 'b4', person_id: 'sam', y: 50 }),
    ];
    const plan = foldPlan(branch, parent);
    expect(plan.map((c) => [c.entity_id, c.person_id])).toEqual([['kitchen', null], [null, 'sam']]);
    expect(plan[0]).toMatchObject({ w: 40, z: 5 });
    expect(plan[1].z).toBe(6);
    expect(plan[0].x === 3 && plan[0].y === 3).toBe(false);
  });
});

describe('kinds in words, for the shared page', () => {
  it('reads a slug as words', async () => {
    const { readableKind } = await import('./canvas');
    expect(readableKind('shoot_day')).toBe('Shoot day');
    expect(readableKind('track')).toBe('Track');
    expect(readableKind('level_flow')).toBe('Level flow');
  });
});

describe('the address of a board', () => {
  it('opens Library, Mood boards, that board, and keeps the rest', async () => {
    const { boardAddress, boardOfAddress } = await import('./canvas-nav');
    const next = boardAddress('https://x.test/studio?project=p1&tab=production&view=money', 'b9');
    const u = new URL(next);
    expect(u.searchParams.get('project')).toBe('p1');
    expect(u.searchParams.get('tab')).toBe('library');
    expect(u.searchParams.get('section')).toBe('boards');
    expect(u.searchParams.get('view')).toBeNull();
    expect(boardOfAddress(u.search)).toBe('b9');
    expect(boardOfAddress('?tab=library')).toBeNull();
  });
});

describe('the parent of a branch started from a card', () => {
  const boards = [
    { id: 'b2', name: 'Look', created_at: '2027-01-02', parent_board_id: 'b1' },
    { id: 'b1', name: 'Film', created_at: '2027-01-01', parent_board_id: null },
    { id: 'b3', name: 'Folded', created_at: '2026-12-01', parent_board_id: null, folded_at: '2026-12-30' },
  ];
  const on = (board_id: string, entity_id: string) => ({ board_id, entity_id, media_id: null });
  it('is the oldest open board that holds the thing, a top-level one first', () => {
    expect(parentBoardFor('maya', [on('b2', 'maya'), on('b1', 'maya'), on('b3', 'maya')], boards)?.id).toBe('b1');
    expect(parentBoardFor('maya', [on('b2', 'maya')], boards)?.id).toBe('b2');
  });
  it('is nothing when no board holds it, or only a folded one does', () => {
    expect(parentBoardFor('maya', [on('b1', 'dock')], boards)).toBeNull();
    expect(parentBoardFor('maya', [on('b3', 'maya')], boards)).toBeNull();
  });
});
