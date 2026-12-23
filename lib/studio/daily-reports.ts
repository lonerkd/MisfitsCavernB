// One daily report per shoot day (owner, 2026-12-05: Wrap reports fold into the production reports). The day's figures come from
// the call sheet, the scenes and the set log; what people write at wrap (incidents, notes) is the `wraps` record for that day number.
// Pure: the view hands over the rows.

export interface WrapNote { id: string; shoot_day_id?: string | null; date: string; dayNumber: number; shotsGot: number; pages: string; incidents: string; notes: string }

export interface DailyReportRow<S> {
  day: number;
  sheet: S | null;
  /** The wrap record written for this day, if any (the newest when a day has more than one). */
  wrap: WrapNote | null;
  /** Further wrap records for the same day, kept and shown so nothing written is hidden. */
  extra: WrapNote[];
}

/**
 * Every shoot day that has a call sheet or a wrap record, in day order. A wrap record linked to its shoot day follows that day
 * when the days renumber (they do until a call sheet is issued): `dayNumberOf` gives a linked day's number now.
 */
export function dailyReports<S extends { shoot_day: number }>(sheets: readonly S[], wraps: readonly WrapNote[], dayNumberOf?: (shootDayId: string) => number | undefined): DailyReportRow<S>[] {
  // Old records were typed into a form and kept as JSON: a day number or a text field can come back as a string or be missing.
  // The list keeps records in the order they were written, so on a tie of dates the later one is the newer.
  const notes = wraps.map((w, order) => ({ ...w, dayNumber: (w.shoot_day_id ? dayNumberOf?.(w.shoot_day_id) : undefined) ?? Number(w.dayNumber), incidents: w.incidents ?? '', notes: w.notes ?? '', order }));
  const days = new Set<number>([...sheets.map((x) => Number(x.shoot_day)), ...notes.map((w) => w.dayNumber)]);
  return [...days].filter((d) => Number.isFinite(d)).sort((a, b) => a - b).map((day) => {
    const mine = notes.filter((w) => w.dayNumber === day).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.order - a.order)
      .map(({ order: _order, ...w }) => w);
    return { day, sheet: sheets.find((x) => Number(x.shoot_day) === day) ?? null, wrap: mine[0] ?? null, extra: mine.slice(1) };
  });
}

/** Whether a wrap record holds anything written (incidents or notes). */
export function hasWrapText(w: Pick<WrapNote, 'incidents' | 'notes'> | null): boolean {
  return !!(w?.incidents?.trim() || w?.notes?.trim());
}

/** A wrap record for a day that had none: the day's date when it has one, the typed figures left empty (the report counts them). */
export function newWrapNote(day: number, date: string | null, fields: { incidents: string; notes: string }, id: string, shootDayId: string | null = null): WrapNote {
  return { id, shoot_day_id: shootDayId, date: date ?? '', dayNumber: day, shotsGot: 0, pages: '', incidents: fields.incidents, notes: fields.notes };
}
