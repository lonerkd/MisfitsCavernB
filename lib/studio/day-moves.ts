/**
 * Moving whole shoot days on the stripboard (BACKLOG 3.18): the rules the database's `move_shoot_day` keeps,
 * read on the client so the board can say why a move is not offered before anyone tries it.
 *
 * A move from `from` to `to` shifts every day between them one place along, so a day with a sent call sheet
 * anywhere in that range refuses the move (owner decision 2026-11-29: a sent sheet fixes its day's number).
 * Inserting an empty day before Day N is the same move from the first unused number to N: Day N and every
 * later day step one later, and Day N is left empty.
 */

/** The first sent day a move from `from` to `to` would shift, or null when the move is allowed. */
export function sentDayInMove(from: number, to: number, sentDays: ReadonlySet<number>): number | null {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  let first: number | null = null;
  for (const d of sentDays) if (d >= lo && d <= hi && (first === null || d < first)) first = d;
  return first;
}

/**
 * The first day number nothing uses: past the last scene's day, the last call sheet's day and the last dated day.
 * An insert moves this empty number into place, so nothing booked rides along with it.
 */
export function firstUnusedDay(...used: Iterable<number | null | undefined>[]): number {
  let max = 0;
  for (const list of used) for (const d of list) if (typeof d === 'number' && d > max) max = d;
  return max + 1;
}

export interface DayTarget {
  day: number;
  /** Why the move is refused (a sent call sheet in the way), or undefined when it is allowed. */
  blocked?: string;
}

/** Every place Day `from` can be moved to on a board of `last` days, each with the reason it is refused, if it is. */
export function dayTargets(from: number, last: number, sentDays: ReadonlySet<number>): DayTarget[] {
  const out: DayTarget[] = [];
  for (let day = 1; day <= last; day++) {
    if (day === from) continue;
    const sent = sentDayInMove(from, day, sentDays);
    out.push(sent === null ? { day } : { day, blocked: `Day ${sent} has a sent call sheet` });
  }
  return out;
}

/** Why an empty day cannot be put before Day `before` (a sent sheet on it or after it), or undefined. */
export function insertBlocked(before: number, end: number, sentDays: ReadonlySet<number>): string | undefined {
  const sent = sentDayInMove(end, before, sentDays);
  return sent === null ? undefined : `Day ${sent} has a sent call sheet`;
}
