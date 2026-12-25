'use client';

// The Path on a shoot day (One Path slice 4, BACKLOG 3.57): when one of the project's call sheets is dated today, the day's own
// path leads the project's Path — the sheet issued, your call read, the clock the crew tap, the day's scenes, the cards, your
// hours — read through the same hook On set draws its day path with, so the hub and the set agree. Only the call sheets are read
// until a sheet is dated today; the rest of the day's data loads only then. Renders nothing on any other day.

import React, { useMemo } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { useCallSheets } from '@/lib/studio';
import { todayLocal } from '@/lib/studio/day-path';
import { pickDay } from '@/lib/studio/onset';

// The day's own line (and the day's data it reads) loads only on a shoot day, so the project page stays as light as before.
const TodayLine = lazyPanel(() => import('./TodayLine').then((m) => m.TodayLine));

export function TodayOnSet({ projectId, userId }: { projectId: string; userId: string | null }) {
  const sheets = useCallSheets(projectId);
  const today = todayLocal();
  const picked = useMemo(() => pickDay(sheets.rows, today), [sheets.rows, today]);
  if (!userId || !picked || picked.when !== 'today') return null;
  return <TodayLine projectId={projectId} userId={userId} sheet={picked.sheet} />;
}
