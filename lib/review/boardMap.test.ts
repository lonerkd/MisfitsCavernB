import { describe, expect, it } from 'vitest';
import type { BoardData } from './compare';
import { boardSideBySide } from './boardMap';

const board = (items: BoardData['items']): BoardData => ({ type: 'board', label: 'B', items, groups: [] });
const card = (id: string, x: number, y: number, w = 200, note = ''): BoardData['items'][number] => ({ id, x, y, w, z: 1, note });

describe('two board versions side by side', () => {
  const before = board([card('a', 0, 0), card('b', 300, 0), card('c', 0, 200)]);
  const after = board([card('a', 0, 0), card('b', 400, 0), card('d', 300, 200)]);
  const r = boardSideBySide(before, after);

  it('marks what stayed, moved, came and went, per side', () => {
    expect(Object.fromEntries(r.before.map((b) => [b.id, b.status]))).toEqual({ a: 'same', b: 'changed', c: 'removed' });
    expect(Object.fromEntries(r.after.map((b) => [b.id, b.status]))).toEqual({ a: 'same', b: 'changed', d: 'added' });
    expect(r.counts).toEqual({ same: 1, added: 1, removed: 1, changed: 1 });
  });

  it('puts both versions on one frame, so a card that did not move sits at the same place on both', () => {
    const a1 = r.before.find((b) => b.id === 'a')!;
    const a2 = r.after.find((b) => b.id === 'a')!;
    expect(a1).toMatchObject({ x: a2.x, y: a2.y, w: a2.w, h: a2.h });
    for (const b of [...r.before, ...r.after]) {
      expect(b.x + b.w).toBeLessThanOrEqual(r.width + 0.001);
      expect(b.y + b.h).toBeLessThanOrEqual(r.height + 0.001);
    }
  });

  it('counts a rewritten or resized card as changed, and handles an empty board', () => {
    const r2 = boardSideBySide(board([card('a', 0, 0, 200, 'x')]), board([card('a', 0, 0, 200, 'y')]));
    expect(r2.counts.changed).toBe(1);
    const empty = boardSideBySide(board([]), board([]));
    expect(empty.before).toEqual([]);
    expect(empty.height).toBeGreaterThan(0);
  });
});
