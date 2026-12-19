// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sceneLineRanges, staggerDelay } from './EditorCenterViews';
import type { ScriptLine } from '@/lib/scriptos/types';

const line = (id: string, type: string, text = id): ScriptLine => ({ id, type, text } as ScriptLine);

describe('staggerDelay (Board/Outline entrance, Dec 12 2026)', () => {
  it('staggers the first cards, then caps — scene 184 does not wait 7.4s', () => {
    expect(staggerDelay(0, 0.04)).toBe(0);
    expect(staggerDelay(5, 0.04)).toBeCloseTo(0.2);
    expect(staggerDelay(183, 0.04)).toBeCloseTo(0.48);
    expect(staggerDelay(183, 0.03)).toBeCloseTo(0.36);
  });
});

describe('sceneLineRanges (one pass, not findIndex per scene)', () => {
  const lines = [
    line('a', 'action', 'Cold open.'),
    line('s1', 'slug', 'INT. KITCHEN - NIGHT'),
    line('a1', 'action'),
    line('c1', 'character', 'MAYA'),
    line('s2', 'slug', 'EXT. PIER - DAY'),
    line('a2', 'action'),
  ];
  const scenes = [lines[1], lines[4]];

  it('aligns each scene with its [start, end) range', () => {
    expect(sceneLineRanges(lines, scenes)).toEqual([
      { start: 1, end: 4 },
      { start: 4, end: 6 },
    ]);
  });

  it('a scene missing from the lines gets an empty range at the end', () => {
    expect(sceneLineRanges(lines, [line('gone', 'slug')])).toEqual([{ start: 6, end: 6 }]);
  });

  it('no scenes, no ranges', () => {
    expect(sceneLineRanges(lines, [])).toEqual([]);
  });
});
