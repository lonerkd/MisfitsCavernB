'use client';

// The shoot day's line at the head of the Path (BACKLOG 3.57): the day's current step from the On set day path, and where it is
// done. Loaded by TodayOnSet only when a call sheet is dated today.

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useCallSheetCalls, useProjectScenes, useProjectShots, useSetLog, type CallSheet } from '@/lib/studio';
import { dayClock, dayProgress } from '@/lib/studio/onset';
import { dayOfSheet, scenesOnShootDay } from '@/lib/film/on-day';
import { placeHref } from '@/lib/os/place-href';
import { dayStepView, useDayPath } from '@/components/studio/production/useDayPath';
import g from '@/components/guides/guides.module.css';
import p from './path.module.css';

export function TodayLine({ projectId, userId, sheet }: { projectId: string; userId: string; sheet: CallSheet }) {
  const log = useSetLog(projectId);
  const calls = useCallSheetCalls(projectId);
  const scenes = useProjectScenes(projectId);
  const shots = useProjectShots(projectId);

  const clock = useMemo(() => dayClock(log.rows.filter((r) => r.call_sheet_id === sheet.id)), [log.rows, sheet.id]);
  const progress = useMemo(
    () => dayProgress(scenesOnShootDay(scenes.rows, dayOfSheet(sheet)), shots.rows),
    [scenes.rows, shots.rows, sheet],
  );
  const dayScenes = useMemo(() => ({ done: progress.scenesDone, total: progress.scenes }), [progress.scenesDone, progress.scenes]);
  const hasCall = calls.rows.some((c) => c.call_sheet_id === sheet.id && c.crew_user_id === userId);
  const path = useDayPath({ projectId, userId, sheet, clock, scenes: dayScenes, hasCall });
  const current = path.current;
  const href = placeHref({ kind: 'studio', tab: 'production', view: dayStepView(current?.place ?? null) }, projectId);

  return (
    <div className={p.today} data-testid="path-today">
      <p className={g.eyebrow}>Shoot day {sheet.shoot_day} is today · {path.done} of {path.steps.length}</p>
      <p className={p.todayTitle}>{current ? `On set next: ${current.title}` : 'The day is done'}</p>
      {current && <p className={g.do}>{current.detail}</p>}
      <div className={g.actions}>
        <Link href={href} className={g.btn}>Open the day</Link>
      </div>
    </div>
  );
}
