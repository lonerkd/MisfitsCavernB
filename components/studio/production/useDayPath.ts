'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCallSheetAcks, useTimesheets, type CallSheet } from '@/lib/studio';
import { dayPath, offloadsOn, type DayPath, type DayStepPlace } from '@/lib/studio/day-path';
import type { DayClock } from '@/lib/studio/onset';
import type { ProductionView } from '@/lib/os/progress';
import { listRecords } from '@/lib/supabase/productionRecords';

const VIEW: Record<Exclude<DayStepPlace, null>, ProductionView> = { schedule: 'schedule', offload: 'mediaoffload', money: 'money' };

/**
 * The day's path for one viewer, read from the data: the sheet issued, their call acknowledged, the clock, the day's scenes, the
 * cards logged for the day, their hours. Shared by On set (which passes the clock and scenes it keeps offline) and the project's
 * Path on a shoot day, so the two can never tell two stories about where the day stands.
 */
export function useDayPath({ projectId, userId, sheet, clock, scenes, hasCall }: {
  projectId: string; userId: string | null; sheet: CallSheet; clock: DayClock; scenes: { done: number; total: number }; hasCall: boolean;
}): DayPath {
  const acks = useCallSheetAcks(projectId);
  const sheetsHours = useTimesheets(projectId);
  const [offloads, setOffloads] = useState<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    let alive = true;
    listRecords(projectId, 'mediaOffloads')
      .then((rows) => { if (alive) setOffloads(rows); })
      .catch(() => { /* offline or refused: the step stays open */ });
    return () => { alive = false; };
  }, [projectId]);

  return useMemo(() => dayPath({
    issued: !!sheet.issued_at,
    seen: hasCall && userId ? acks.rows.some((a) => a.call_sheet_id === sheet.id && a.user_id === userId) : null,
    clock,
    scenes,
    offloads: offloadsOn(offloads, sheet.shoot_date ?? null),
    hoursLogged: hasCall && userId && sheet.shoot_date ? sheetsHours.rows.some((t) => t.user_id === userId && t.work_date === sheet.shoot_date) : null,
  }), [sheet.issued_at, sheet.id, sheet.shoot_date, hasCall, userId, acks.rows, clock, scenes, offloads, sheetsHours.rows]);
}

/** Where a day step's place is worked, as a Production view (a step with no place is done on On set itself). */
export function dayStepView(place: DayStepPlace): ProductionView {
  return place ? VIEW[place] : 'onset';
}

