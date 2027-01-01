// Which scenes are on a shoot day (BACKLOG 3.18, shoot days by their record). The one rule every reader uses: a scene linked to
// a day's record (`shoot_day_id`) is on that day and no other; a scene with no link yet is placed by its number. The stripboard
// writes the number and the film graph's trigger keeps the link, so the two agree; where they ever disagree, the link wins.
// Pure.

/** What a scene carries about its day: the link to the day's record, and the number it was given. */
export interface OnDayScene { shoot_day_id?: string | null; shoot_day?: number | null }

/** A day as a reader knows it: its number, and its record's id when the reader has one (a call sheet's `shoot_day_id`, a `shoot_days` row). */
export interface DayRef { id?: string | null; day_number: number }

/**
 * Whether a scene is on this day. `unscheduled` is the day an unnumbered scene counts as, for a reader that puts those on one
 * (the call sheets count them on Day 1, as `move_shoot_day` does); without it, an unnumbered scene is on no day.
 */
export function isOnShootDay(scene: OnDayScene, day: DayRef, unscheduled?: number): boolean {
  if (scene.shoot_day_id && day.id) return scene.shoot_day_id === day.id;
  const n = scene.shoot_day ?? unscheduled;
  return n != null && n === day.day_number;
}

/** The scenes on this day, in the order given. */
export function scenesOnShootDay<T extends OnDayScene>(scenes: readonly T[], day: DayRef, unscheduled?: number): T[] {
  return scenes.filter((s) => isOnShootDay(s, day, unscheduled));
}

/** Day `n` as a reference: with its record's id when the project has a `shoot_days` row of that number. */
export function dayByNumber(days: ReadonlyArray<{ id: string; day_number: number }>, n: number): DayRef {
  return { id: days.find((d) => d.day_number === n)?.id ?? null, day_number: n };
}

/** A call sheet's day: its number, and the day record it is linked to. */
export function dayOfSheet(sheet: { shoot_day: number; shoot_day_id?: string | null }): DayRef {
  return { id: sheet.shoot_day_id ?? null, day_number: sheet.shoot_day };
}

/**
 * The call sheet of a day: the one linked to the day's record when both sides carry the link, else the one with the day's number.
 * A day has at most one sheet (`call_sheets_shoot_day_key`), so the first match is the sheet.
 */
export function sheetOfDay<T extends { shoot_day: number; shoot_day_id?: string | null }>(sheets: readonly T[], day: DayRef | number): T | undefined {
  const ref = typeof day === 'number' ? { id: null, day_number: day } : day;
  return (ref.id ? sheets.find((s) => s.shoot_day_id === ref.id) : undefined)
    ?? sheets.find((s) => s.shoot_day === ref.day_number && (!ref.id || !s.shoot_day_id));
}
