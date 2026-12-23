// A festival's deadline as a plain phrase: "closes in 5 days", "closes today",
// "closed 3 days ago". Only a planned submission can still be missed, so the
// others show no warning.
import type { FestivalRow } from '@/lib/supabase/project-hub';

export interface DeadlineNote { text: string; tone: 'ok' | 'soon' | 'late' }

const DAY = 86_400_000;

function dayNumber(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY);
}

export function festivalDeadline(f: Pick<FestivalRow, 'deadline' | 'status'>, today: Date = new Date()): DeadlineNote | null {
  if (!f.deadline || f.status !== 'planned') return null;
  const due = dayNumber(f.deadline);
  if (due === null) return null;
  const now = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / DAY);
  const left = due - now;
  if (left < 0) return { text: `closed ${-left} day${left === -1 ? '' : 's'} ago`, tone: 'late' };
  if (left === 0) return { text: 'closes today', tone: 'soon' };
  return { text: `closes in ${left} day${left === 1 ? '' : 's'}`, tone: left <= 14 ? 'soon' : 'ok' };
}
