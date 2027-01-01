// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { buildBoard, dayOutOfDays } from '@/lib/studio/stripboard';
import { DoodTable } from './DoodTable';

afterEach(cleanup);

// Scenes by shoot day; the cast comes from the film graph (a function), exactly as the Stripboard and the Production tab pass it.
const scene = (n: number, day: number) => ({ id: `s${n}`, scene_number: n, shoot_day: day, est_duration: null, status: 'planned', heading: `INT. PLACE ${n} - DAY` }) as never;
const cast = (s: { id: string }) => ({ s1: ['MAYA'], s2: ['ELI'], s3: ['MAYA'] } as Record<string, string[]>)[s.id] ?? [];

describe('DoodTable', () => {
  it('shows SW start, H hold and WF finish from the shared engine', () => {
    const board = buildBoard([scene(1, 1), scene(2, 2), scene(3, 3)], 64, cast as never, () => 'x');
    render(<DoodTable board={board} dood={dayOutOfDays(board)} />);
    const maya = screen.getByText('MAYA').closest('tr')!;
    expect([...maya.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['SW', 'H', 'WF', '2']);
    // T and R require explicit data; the engine never infers them: with no rehearsals given, no data cell contains T or R.
    for (const tr of screen.getAllByRole('row')) {
      expect([...tr.querySelectorAll('td')].map((td) => td.textContent)).not.toContain('T');
      expect([...tr.querySelectorAll('td')].map((td) => td.textContent)).not.toContain('R');
    }
  });

  it('puts each dated rehearsal day before the shoot days, with R for whoever is called (4.10)', () => {
    const board = buildBoard([scene(1, 1), scene(2, 2), scene(3, 3)], 64, cast as never, () => 'x');
    const rehearsals = { dates: ['2027-02-01'], called: new Map([['ELI', new Set(['2027-02-01'])]]) };
    render(<DoodTable board={board} dood={dayOutOfDays(board)} rehearsals={rehearsals} />);
    expect(document.querySelector('th[data-rehearsal="2027-02-01"]')?.textContent).toMatch(/^R /);
    const eli = screen.getByText('ELI').closest('tr')!;
    expect([...eli.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['R', '', 'SWF', '', '1'].map((c) => c || '·'));
    const maya = screen.getByText('MAYA').closest('tr')!;
    expect([...maya.querySelectorAll('td')][0].textContent).toBe('·');
    expect(screen.getByText('rehearse')).toBeTruthy();
  });

  it('no cast says where cast comes from', () => {
    render(<DoodTable board={[]} dood={[]} />);
    expect(screen.getByText(/no cast yet/i)).toBeTruthy();
  });
});
