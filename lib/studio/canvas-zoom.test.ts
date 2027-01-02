import { describe, it, expect } from 'vitest';
import { clampZoom, scrollAfterZoom, zoomIn, zoomLabel, zoomOut } from './canvas-zoom';

describe('canvas zoom', () => {
  it('keeps the level between 100% and 300% in half steps', () => {
    expect(clampZoom(0)).toBe(1);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(9)).toBe(3);
    expect(clampZoom(1.7)).toBe(1.5);
    expect(zoomIn(3)).toBe(3);
    expect(zoomOut(1)).toBe(1);
    expect(zoomIn(1)).toBe(1.5);
    expect(zoomLabel(2.5)).toBe('250%');
  });
  it('keeps the centre of the window on the same point of the board', () => {
    // A 1000 px window on a board drawn 1000 px wide, zoomed to 2000 px: the centre (500) stays the centre.
    expect(scrollAfterZoom(0, 1000, 1000, 2000)).toBe(500);
    // Zoomed back out, nothing is left to scroll.
    expect(scrollAfterZoom(500, 1000, 2000, 1000)).toBe(0);
    expect(scrollAfterZoom(0, 1000, 0, 1000)).toBe(0);
  });
});
