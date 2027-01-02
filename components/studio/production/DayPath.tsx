'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import type { CallSheet } from '@/lib/studio';
import type { DayClock } from '@/lib/studio/onset';
import type { Place } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { dayStepView, useDayPath } from './useDayPath';
import o from './onset.module.css';
import { Button } from '@/components/ui/Button';

/**
 * What to do next on this shoot day, read from the data: the call sheet sent, your call read, the clock the crew tap, the day's
 * scenes, the cards backed up, your hours. Each step is done because the suite can see it, not because someone ticked it.
 * Its own reads fail quietly (a day on set can be offline): a step it cannot read stays open.
 */
export function DayPath({ sheet, clock, scenes, hasCall, onNavigate }: {
  sheet: CallSheet; clock: DayClock; scenes: { done: number; total: number }; hasCall: boolean; onNavigate: (place: Place) => boolean;
}) {
  const { project, userId } = useStudio();
  const path = useDayPath({ projectId: project.id, userId, sheet, clock, scenes, hasCall });

  return (
    <section className={o.dayPath} aria-label="The day’s path" data-testid="day-path">
      <p className={o.eyebrow}>{path.current ? `Next: ${path.current.title}` : 'The day is done'} · {path.done} of {path.steps.length}</p>
      <ol className={o.dayPathList}>
        {path.steps.map((st) => {
          const isCurrent = path.current?.id === st.id;
          return (
            <li key={st.id} className={isCurrent ? o.dayPathCurrent : undefined} aria-current={isCurrent ? 'step' : undefined}>
              {st.done ? <Check size={14} aria-label="done" /> : <Circle size={14} aria-label="to do" />}
              <span><strong>{st.title}</strong> · {st.detail}</span>
              {isCurrent && st.place && (
                <Button variant="bare" type="button" className={o.dayPathGo} onClick={() => onNavigate({ kind: 'studio', tab: 'production', view: dayStepView(st.place) })}>Open</Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
