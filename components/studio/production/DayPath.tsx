'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Circle } from 'lucide-react';
import { useCallSheetAcks, useTimesheets, type CallSheet } from '@/lib/studio';
import { dayPath, type DayStepPlace } from '@/lib/studio/day-path';
import type { DayClock } from '@/lib/studio/onset';
import type { Place, ProductionView } from '@/lib/os/progress';
import { listRecords } from '@/lib/supabase/productionRecords';
import { useStudio } from '../StudioContext';
import o from './onset.module.css';

const VIEW: Record<Exclude<DayStepPlace, null>, ProductionView> = { schedule: 'schedule', offload: 'mediaoffload', money: 'money' };

/**
 * What to do next on this shoot day, read from the data: the call sheet sent, your call read, the clock the crew tap, the day's
 * scenes, the cards backed up, your hours. Each step is done because the suite can see it, not because someone ticked it.
 * Its own reads fail quietly (a day on set can be offline): a step it cannot read stays open.
 */
export function DayPath({ sheet, clock, scenes, hasCall, onNavigate }: {
  sheet: CallSheet; clock: DayClock; scenes: { done: number; total: number }; hasCall: boolean; onNavigate: (place: Place) => boolean;
}) {
  const { project, userId } = useStudio();
  const acks = useCallSheetAcks(project.id);
  const sheetsHours = useTimesheets(project.id);
  const [offloads, setOffloads] = useState<{ total: number; pending: number }>({ total: 0, pending: 0 });
  useEffect(() => {
    let alive = true;
    listRecords(project.id, 'mediaOffloads')
      .then((rows) => { if (alive) setOffloads({ total: rows.length, pending: rows.filter((r) => r.status === 'pending').length }); })
      .catch(() => { /* offline or refused: the step stays open */ });
    return () => { alive = false; };
  }, [project.id]);

  const path = useMemo(() => dayPath({
    issued: !!sheet.issued_at,
    seen: hasCall && userId ? acks.rows.some((a) => a.call_sheet_id === sheet.id && a.user_id === userId) : null,
    clock,
    scenes,
    offloads,
    hoursLogged: hasCall && userId && sheet.shoot_date ? sheetsHours.rows.some((t) => t.user_id === userId && t.work_date === sheet.shoot_date) : null,
  }), [sheet.issued_at, sheet.id, sheet.shoot_date, hasCall, userId, acks.rows, clock, scenes, offloads, sheetsHours.rows]);

  return (
    <section className={o.dayPath} aria-label="The day’s path" data-testid="day-path">
      <p className={o.eyebrow}>{path.current ? `Next: ${path.current.title}` : 'The day is done'} · {path.done} of {path.steps.length}</p>
      <ol className={o.dayPathList}>
        {path.steps.map((st) => {
          const isCurrent = path.current?.id === st.id;
          return (
            <li key={st.id} className={isCurrent ? o.dayPathCurrent : undefined} aria-current={isCurrent ? 'step' : undefined}>
              {st.done ? <Check size={13} aria-label="done" /> : <Circle size={13} aria-label="to do" />}
              <span><strong>{st.title}</strong> · {st.detail}</span>
              {isCurrent && st.place && (
                <button type="button" className={o.dayPathGo} onClick={() => onNavigate({ kind: 'studio', tab: 'production', view: VIEW[st.place!] })}>Open</button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
