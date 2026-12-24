// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { DoodTable } from '@/components/studio/production/DoodTable';
import { DERIVED_DOOD_CODES, DOOD_CODES } from '@/lib/industry/rules';
import { buildBoard, dayOutOfDays } from './stripboard';
import { doodDoc } from './dood-print';

// Every code the engine can derive, on both report surfaces (the screen's table and the printed report), in the words of DOOD_CODES.
const scene = (n: number, day: number) => ({ id: `s${n}`, scene_number: n, shoot_day: day, location: null, int_ext: null, day_night: null, page_eighths: 8 }) as never;
// MAYA: days 1, 2, 4 (start, work, hold, finish). JO: day 3 only.
const cast = (s: { id: string }) => ({ s1: ['MAYA'], s2: ['MAYA'], s3: ['JO'], s4: ['MAYA'] } as Record<string, string[]>)[s.id] ?? [];
const board = () => buildBoard([scene(1, 1), scene(2, 2), scene(3, 3), scene(4, 4)], 64, cast as never, () => 'x');
const note = () => {
  const doc = doodDoc({ project: 'P', days: [1], rows: [], generated: 'today' });
  return doc.blocks.find((b) => b.type === 'note') as { text: string };
};

describe('DOOD codes on the report surfaces', () => {
  it.each(DERIVED_DOOD_CODES)('%s is in a row of the table, and the printed report says what it means', (code) => {
    const b = board();
    render(<DoodTable board={b} dood={dayOutOfDays(b)} />);
    expect(screen.getAllByRole('cell').map((td) => td.textContent)).toContain(code);
    cleanup();
    expect(note().text).toContain(`${code} ${DOOD_CODES[code].toLowerCase()}`);
  });

  it("the screen's legend and caption name exactly the codes a schedule can derive", () => {
    const b = board();
    const { container } = render(<DoodTable board={b} dood={dayOutOfDays(b)} />);
    expect([...container.querySelectorAll('strong')].map((e) => e.textContent)).toEqual([...DERIVED_DOOD_CODES]);
    expect(container.querySelector('caption')!.textContent).toBe(`Day out of days: ${DERIVED_DOOD_CODES.map((c) => `${c} ${DOOD_CODES[c].toLowerCase()}`).join(', ')}`);
    cleanup();
  });

  it('the printed legend names no code the engine never derives', () => {
    const never = Object.keys(DOOD_CODES).filter((c) => !(DERIVED_DOOD_CODES as readonly string[]).includes(c));
    for (const code of never) expect(note().text).not.toContain(DOOD_CODES[code].toLowerCase());
  });
});
