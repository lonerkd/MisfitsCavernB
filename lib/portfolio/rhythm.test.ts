import { describe, it, expect } from 'vitest';
import { desktopRhythm, phoneRhythm, desktopPlacement, cellsOf, DESKTOP_COLUMNS, type PieceSpan } from './rhythm';

/** Lay the spans out the way CSS grid's dense auto-placement does, and return the occupied cells. */
function pack(spans: PieceSpan[]): boolean[][] {
  const grid: boolean[][] = [];
  const free = (r: number, c: number) => !(grid[r]?.[c]);
  const take = (r: number, c: number) => { (grid[r] ||= Array(DESKTOP_COLUMNS).fill(false))[c] = true; };
  for (const span of spans) {
    const w = span === 'wide' ? 6 : span === 'half' ? 3 : 2;
    const h = span.startsWith('tall') ? 2 : 1;
    const fixedCol = span === 'tall-left' ? 0 : span === 'tall-right' ? 4 : null;
    let placed = false;
    for (let r = 0; !placed; r++) {
      for (let c = fixedCol ?? 0; c <= (fixedCol ?? DESKTOP_COLUMNS - w) && !placed; c++) {
        let fits = true;
        for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) if (!free(r + dr, c + dc)) fits = false;
        if (fits) {
          for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) take(r + dr, c + dc);
          placed = true;
        }
      }
    }
  }
  return grid;
}

describe('desktopRhythm', () => {
  it('gives every piece a span', () => {
    for (let n = 0; n <= 40; n++) expect(desktopRhythm(n)).toHaveLength(n);
  });

  it('never leaves a hole in the grid, whatever the count', () => {
    for (let n = 1; n <= 40; n++) {
      const grid = pack(desktopRhythm(n));
      grid.forEach((row, r) => expect(row.every(Boolean), `count ${n}, row ${r}`).toBe(true));
      const cells = desktopRhythm(n).reduce((s, x) => s + cellsOf(x), 0);
      expect(cells % DESKTOP_COLUMNS).toBe(0);
    }
  });

  it('leads with the first piece full width and then varies the sizes', () => {
    const r = desktopRhythm(16);
    expect(r[0]).toBe('wide');
    expect(r.slice(1, 6)).toEqual(['tall-left', 'third', 'third', 'third', 'third']);
    expect(r.slice(6, 8)).toEqual(['half', 'half']);
    expect(r.slice(8, 13)).toEqual(['tall-right', 'third', 'third', 'third', 'third']);
    expect(r.slice(13, 16)).toEqual(['third', 'third', 'third']);
  });

  it('pairs two pieces rather than stacking two wide ones', () => {
    expect(desktopRhythm(2)).toEqual(['half', 'half']);
    expect(desktopRhythm(3)).toEqual(['wide', 'half', 'half']);
    expect(desktopRhythm(1)).toEqual(['wide']);
  });

  it('gives a tall piece no ratio of its own, so it fills its two rows', () => {
    expect(desktopPlacement('tall-left').aspectRatio).toBeUndefined();
    expect(desktopPlacement('tall-right')).toMatchObject({ gridColumn: '5 / span 2', gridRow: 'span 2' });
    expect(desktopPlacement('third').aspectRatio).toBe('16/9');
  });
});

describe('the rest, when the hero leads with the first piece', () => {
  it('starts straight into the cycle and still never leaves a hole', () => {
    expect(desktopRhythm(5, { lead: false })).toEqual(['tall-left', 'third', 'third', 'third', 'third']);
    expect(desktopRhythm(1, { lead: false })).toEqual(['wide']);
    for (let n = 1; n <= 40; n++) {
      const spans = desktopRhythm(n, { lead: false });
      expect(spans).toHaveLength(n);
      pack(spans).forEach((row, r) => expect(row.every(Boolean), `count ${n}, row ${r}`).toBe(true));
    }
  });

  it('runs two-up on a phone, an odd last one full', () => {
    expect(phoneRhythm(3, { lead: false })).toEqual(['half', 'half', 'full']);
    expect(phoneRhythm(2, { lead: false })).toEqual(['half', 'half']);
  });
});

describe('phoneRhythm', () => {
  it('leads full width, runs the rest two-up, and an odd last one full', () => {
    expect(phoneRhythm(0)).toEqual([]);
    expect(phoneRhythm(1)).toEqual(['full']);
    expect(phoneRhythm(3)).toEqual(['full', 'half', 'half']);
    expect(phoneRhythm(4)).toEqual(['full', 'half', 'half', 'full']);
  });
});
