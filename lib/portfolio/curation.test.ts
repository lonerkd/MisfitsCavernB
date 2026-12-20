import { describe, it, expect } from 'vitest';
import { arrange, move, togglePin, placements, MAX_PINNED, showcase } from './curation';

const P = (id: string, extra: { pinned?: boolean; position?: number; year?: number } = {}) => ({ id, ...extra });

describe('arranging a portfolio', () => {
  it('pinned first, then chosen position, then newest year, unarranged after arranged', () => {
    const list = [P('old', { year: 2019 }), P('new', { year: 2024 }), P('pos0', { position: 0, year: 2000 }), P('pin', { pinned: true, year: 1990 })];
    expect(arrange(list).map((p) => p.id)).toEqual(['pin', 'pos0', 'new', 'old']);
  });
  it('moves a piece one step within its group, and stays put at an end or a group edge', () => {
    const list = [P('a', { pinned: true, position: 0 }), P('b', { position: 1 }), P('c', { position: 2 })];
    expect(move(list, 'c', -1).map((p) => p.id)).toEqual(['a', 'c', 'b']);
    expect(move(list, 'b', -1).map((p) => p.id)).toEqual(['a', 'b', 'c']); // cannot cross into the pinned group
    expect(move(list, 'c', 1).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(placements(move(list, 'c', -1)).map((x) => x.position)).toEqual([0, 1, 2]);
  });
  it('pins a piece to the end of the pinned group, unpins it, and refuses a fourth pin', () => {
    const list = [P('a', { pinned: true, position: 0 }), P('b', { position: 1 }), P('c', { position: 2 })];
    expect(togglePin(list, 'c')!.map((p) => `${p.id}${p.pinned ? '*' : ''}`)).toEqual(['a*', 'c*', 'b']);
    const full = Array.from({ length: MAX_PINNED + 1 }, (_, i) => P(`p${i}`, { pinned: i < MAX_PINNED, position: i }));
    expect(togglePin(full, `p${MAX_PINNED}`)).toBeNull();
    expect(togglePin(full, 'p0')!.find((p) => p.id === 'p0')!.pinned).toBe(false);
  });
});

describe('showcase', () => {
  const piece = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: `Film ${id}`, year: 2026, category: 'Feature', ...extra });

  it('shows a project reached twice (a pitch board and a credit) once, where it was placed first', () => {
    const { pieces, repeats } = showcase([
      piece('a', { position: 0, source_project_id: 'p1', title: 'One' }),
      piece('b', { position: 1 }),
      piece('c', { position: 2, source_project_id: 'p1', title: 'One (credit)' }),
    ]);
    expect(pieces.map((p) => p.id)).toEqual(['a', 'b']);
    expect(repeats).toBe(1);
  });

  it('treats the same title, year and kind as one piece, case and spaces aside', () => {
    const { pieces, repeats } = showcase([
      piece('a', { position: 0, title: 'Night Walk' }),
      piece('b', { position: 1, title: ' night walk ', source_project_id: 'p2' }),
    ]);
    expect(pieces.map((p) => p.id)).toEqual(['a']);
    expect(repeats).toBe(1);
  });

  it('keeps two films that only share a title but not the year or kind', () => {
    const { pieces } = showcase([
      piece('a', { position: 0, title: 'Home', year: 2024 }),
      piece('b', { position: 1, title: 'Home', year: 2026 }),
      piece('c', { position: 2, title: 'Home', year: 2024, category: 'Short Film' }),
    ]);
    expect(pieces).toHaveLength(3);
  });

  it('shows the copy with a picture in the first copy\'s place', () => {
    const { pieces } = showcase([
      piece('a', { position: 0, source_project_id: 'p1' }),
      piece('b', { position: 1 }),
      piece('c', { position: 2, source_project_id: 'p1', cover_url: 'https://example.com/still.jpg' }),
    ]);
    expect(pieces.map((p) => p.id)).toEqual(['c', 'b']);
  });

  it('never merges untitled pieces by title', () => {
    const { pieces } = showcase([piece('a', { title: '' }), piece('b', { title: '' })]);
    expect(pieces).toHaveLength(2);
  });
});

describe('withoutRepeats (the public person page)', () => {
  it('drops a later copy, keeps the order, and shows the copy that has a picture in the earlier place', async () => {
    const { withoutRepeats } = await import('./curation');
    const out = withoutRepeats([
      { id: 'a', title: 'The Pier', year: 2026, category: 'Short', cover_url: null },
      { id: 'b', title: 'Other', year: 2025, category: 'Short', cover_url: null },
      { id: 'c', title: 'the pier', year: 2026, category: 'short', cover_url: 'x.png' },
    ]);
    expect(out.map((p) => p.id)).toEqual(['c', 'b']);
  });
  it('never merges untitled pieces', async () => {
    const { withoutRepeats } = await import('./curation');
    expect(withoutRepeats([{ id: 'a', title: '' }, { id: 'b', title: '' }])).toHaveLength(2);
  });
});
