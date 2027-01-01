'use client';

import React from 'react';
import { DERIVED_DOOD_CODES, DOOD_CODES } from '@/lib/industry/rules';
import type { BoardDay, dayOutOfDays, RehearsalDays } from '@/lib/studio/stripboard';
import b from './stripboard.module.css';
import { WideView } from '@/components/phone/WideView';

/** A rehearsal day's column label: R and the short date. */
export const rehearsalLabel = (date: string): string =>
  `R ${new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;

/**
 * The day-out-of-days table: one row per cast member, one column per shoot day, and before them one column per dated
 * rehearsal day with R where the person is called (4.10). Shared by the Stripboard and the Production tab's view.
 */
export function DoodTable({ board, dood, rehearsals }: { board: BoardDay[]; dood: ReturnType<typeof dayOutOfDays>; rehearsals?: RehearsalDays | null }) {
  const rDates = rehearsals?.dates ?? [];
  const legend = rDates.length ? [...DERIVED_DOOD_CODES, 'R' as const] : [...DERIVED_DOOD_CODES];
  if (dood.length === 0) {
    return <p className={b.hint}>{"No cast yet \u2014 speaking parts come from the script\u2019s dialogue; they appear here once scenes are scheduled."}</p>;
  }
  return (
    <WideView id="dood" what="every shoot day">
    <div className={b.dood}>
      <table className={b.doodTable}>
        <caption className="sr-only">Day out of days: {legend.map((k) => `${k} ${DOOD_CODES[k].toLowerCase()}`).join(', ')}</caption>
        <thead>
          <tr><th scope="col">Cast</th>{rDates.map((d) => <th key={`r${d}`} scope="col" data-rehearsal={d}>{rehearsalLabel(d)}</th>)}{board.map((d) => <th key={d.day} scope="col">{d.day}</th>)}<th scope="col">Days</th></tr>
        </thead>
        <tbody>
          {dood.map((r) => (
            <tr key={r.name}>
              <th scope="row" style={{ fontWeight: 400 }}>{r.name}</th>
              {rDates.map((d) => { const on = rehearsals?.called.get(r.name)?.has(d); return <td key={`r${d}`} className={on ? b.code_R : undefined}>{on ? 'R' : '·'}</td>; })}
              {r.cells.map((c, i) => <td key={i} className={c ? b[`code_${c}`] : undefined}>{c || '·'}</td>)}
              <td>{r.worked}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={b.legend}>
        {legend.map((k) => <span key={k}><strong>{k}</strong> {DOOD_CODES[k].toLowerCase()}</span>)}
      </div>
    </div>
    </WideView>
  );
}
