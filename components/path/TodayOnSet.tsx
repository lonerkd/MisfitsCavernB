'use client';

// The Path on a shoot day (One Path slice 4, BACKLOG 3.57): when one of the project's call sheets is dated today, the day's own
// path leads the project's Path — the sheet issued, your call read, the clock the crew tap, the day's scenes, the cards, your
// hours — read through the same hook On set draws its day path with, so the hub and the set agree. Only the call sheets are read
// until a sheet is dated today; the rest of the day's data loads only then. Renders nothing on any other day.

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useCallSheetCalls, useCallSheets, useProjectScenes, useProjectShots, useSetLog, type CallSheet } from '@/lib/studio';
import { todayLocal } from '@/lib/studio/day-path';
import { dayClock, dayProgress, pickDay } from '@/lib/studio/onset';
import { placeHref } from '@/lib/os/progress';
import { dayStepView, useDayPath } from '@/components/studio/production/useDayPath';
import g from '@/components/guides/guides.module.css';
import p from './path.module.css';

export function TodayOnSet({ projectId, userId }: { projectId: string; userId: string | null }) {
  const sheets = useCallSheets(projectId);
  const today = todayLocal();
  const picked = useMemo(() => pickDay(sheets.rows, today), [sheets.rows, today]);
  if (!userId || !picked || picked.when !== 'today') return null;
  return <TodayLine projectId={projectId} userId={userId} sheet={picked.sheet} />;
}

function TodayLine({ projectId, userId, sheet }: { projectId: string; userId: string; sheet: CallSheet }) {
  const log = useSetLog(projectId);
  const calls = useCallSheetCalls(projectId);
  const scenes = useProjectScenes(projectId);
  const shots = useProjectShots(projectId);

  const clock = useMemo(() => dayClock(log.rows.filter((r) => r.call_sheet_id === sheet.id)), [log.rows, sheet.id]);
  const progress = useMemo(
    () => dayProgress(scenes.rows.filter((sc) => sc.shoot_day === sheet.shoot_day), shots.rows),
    [scenes.rows, shots.rows, sheet.shoot_day],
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
