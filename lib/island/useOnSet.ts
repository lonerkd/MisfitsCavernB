'use client';
import { useEffect, useState } from 'react';
import { useProject } from '@/lib/os';
import { studio, useShootDays } from '@/lib/studio';
import { dayClock, dayStatus, plannedWrapAt } from '@/lib/studio/onset';
import { localDate, onSetLine, shootDayToday } from './onset';

/** Said when the day changes under the island (a stamp from it, or stepping out), so every reader looks again at once. */
export const ON_SET_EVENT = 'mc:onset-changed';

const key = (dayId: string) => `mc-onset-away:${dayId}`;

function wasAway(dayId: string): boolean {
  try { return !!localStorage.getItem(key(dayId)); } catch { return false; }
}

/** `line`: where the day is (phase, time on set, to wrap or over), once the crew call is stamped; `short` is for the phone. */
export interface OnSet {
  label: string;
  line: { short: string; full: string } | null;
  away: () => void;
  /** The day's sheet and whether it can still be wrapped (crew called, not wrapped): what the island's Wrap stamps. */
  wrap?: { projectId: string; sheetId: string } | null;
}

/** Set on a shoot day, until the person steps out of it (per device, for that day). */
export function useOnSet(): OnSet | null {
  const { activeProject } = useProject();
  const days = useShootDays(activeProject?.id ?? null).rows;
  // The days arrive after mount, so reading the clock and the device here never disagrees with the server's page.
  const [today] = useState(() => localDate(new Date()));
  const [steppedOut, setSteppedOut] = useState<string | null>(null);
  const day = shootDayToday(days, today);
  const onToday = !!day && steppedOut !== day.id && !wasAway(day.id);
  // The day's own clock, read only while it is a shoot day and the person has not stepped out, and re-read every 30 seconds
  // (a narrow read of one call sheet and its clock stamps, not a live subscription: the island is on every page, and
  // both the desktop island and the phone's pill ask).
  const projectId = onToday ? activeProject?.id ?? null : null;
  const dayNumber = day?.day_number ?? null;
  // What was read is kept with the project and day it was read for, so another project's label never shows this one's clock.
  const [read, setRead] = useState<{ key: string; data: Awaited<ReturnType<typeof studio.getDayClock>> } | null>(null);
  const readKey = projectId && dayNumber !== null ? `${projectId}:${dayNumber}` : null;
  const clockData = read && read.key === readKey ? read.data : null;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!projectId || dayNumber === null) return;
    let cancelled = false;
    const key = `${projectId}:${dayNumber}`;
    const reload = () => {
      setNow(new Date());
      studio.getDayClock(projectId, dayNumber).then((d) => { if (!cancelled) setRead({ key, data: d }); }).catch(() => { /* the line just stays as it was */ });
    };
    reload();
    const t = window.setInterval(reload, 30_000);
    window.addEventListener(ON_SET_EVENT, reload);
    return () => { cancelled = true; window.clearInterval(t); window.removeEventListener(ON_SET_EVENT, reload); };
  }, [projectId, dayNumber]);
  // Stepping out in one place (the island's Leave) reaches the others that hold this hook.
  const [, setTick] = useState(0);
  useEffect(() => {
    const again = () => setTick((n) => n + 1);
    window.addEventListener(ON_SET_EVENT, again);
    return () => window.removeEventListener(ON_SET_EVENT, again);
  }, []);
  if (!day || !onToday) return null;
  // Nothing to say until the crew call is stamped (a wrap stamped with no call is not a day to report on).
  const clock = clockData?.sheet ? dayClock(clockData.rows) : null;
  const line = clockData?.sheet && clock?.call ? onSetLine(dayStatus(clock, now, plannedWrapAt(clockData.sheet.shoot_date, clockData.sheet.estimated_wrap, clock.call))) : null;
  const wrap = line && !clock?.wrap && projectId && clockData?.sheet ? { projectId, sheetId: clockData.sheet.id } : null;
  return {
    label: `On set · Day ${day.day_number}`,
    line,
    wrap,
    away: () => {
      setSteppedOut(day.id);
      try { localStorage.setItem(key(day.id), '1'); } catch { /* kept for this visit only */ }
      window.dispatchEvent(new Event(ON_SET_EVENT));
    },
  };
}
