// The stripboard, pure: each shoot day as a column of strips, with what a
// 1st AD checks at a glance — pages against the day's length, how many
// locations (company moves), who's called — and the Day-out-of-Days grid.

import { doodCode } from '@/lib/industry/rules';
import { eighthsOf } from './shoot-days';
import { placeName } from './locations';

export interface StripScene {
  id: string;
  scene_number: number;
  heading?: string | null;
  title?: string | null;
  location: string | null;
  location_id?: string | null;
  time_of_day: string | null;
  est_duration: string | null;
  shoot_day: number | null;
  status?: string | null;
  /** Whether the reader was unsure about this scene's read (deep brain). */
  doubtful?: boolean;
}

/** The industry strip colours: white INT day, yellow EXT day, blue INT night, green EXT night. */
export type StripKind = 'int-day' | 'ext-day' | 'int-night' | 'ext-night';

export function stripKind(s: Pick<StripScene, 'heading' | 'title' | 'location' | 'time_of_day'>): StripKind {
  const head = `${s.heading ?? s.title ?? ''}`.toUpperCase();
  const ext = /^\s*(\d+[A-Z]?\s+)?(EXT|E\/I|EXT\.?\/INT)/.test(head) || (/\bEXT\b/.test(head) && !/\bINT\b/.test(head));
  const night = /NIGHT|DUSK|EVENING|DARK/i.test(s.time_of_day ?? '') || /\b(NIGHT|DUSK|EVENING)\b/.test(head);
  return `${ext ? 'ext' : 'int'}-${night ? 'night' : 'day'}` as StripKind;
}

export const STRIP_LABEL: Record<StripKind, string> = {
  'int-day': 'INT · DAY', 'ext-day': 'EXT · DAY', 'int-night': 'INT · NIGHT', 'ext-night': 'EXT · NIGHT',
};


/** The place, not the room: moving between rooms of one place is not a company move. */
const locationKey = (s: StripScene) => placeName(s.location);

export interface BoardDay {
  day: number;
  scenes: StripScene[];
  eighths: number;
  /** Distinct locations, in shooting order. More than one means a company move. */
  locations: string[];
  cast: string[];
  over: boolean;
  /** How many scenes in this day had a doubtful read. */
  doubtful: number;
}

/**
 * Days 1…last, including empty ones (a gap is a real day off the board until
 * something moves into it), each with its strips in scene order.
 */
export function buildBoard(
  scenes: StripScene[],
  capacityEighths: number,
  castFor: (s: StripScene) => string[] = () => [],
  /** Where a scene shoots (graph first); defaults to the heading's text. */
  placeFor: (s: StripScene) => string = locationKey,
): BoardDay[] {
  const last = scenes.reduce((m, s) => Math.max(m, s.shoot_day ?? 1), 0);
  return Array.from({ length: last }, (_, i) => {
    const day = i + 1;
    const list = scenes.filter((s) => (s.shoot_day ?? 1) === day).sort((a, b) => a.scene_number - b.scene_number);
    const eighths = list.reduce((n, s) => n + eighthsOf(s.est_duration), 0);
    const locations = Array.from(new Set(list.map(placeFor).filter(Boolean)));
    const cast = Array.from(new Set(list.flatMap(castFor))).sort();
    const doubtful = list.filter((s) => s.doubtful).length;
    return { day, scenes: list, eighths, locations, cast, over: eighths > capacityEighths, doubtful };
  });
}

/** Eighths as a page count the way a schedule writes it: 1 3/8, 7/8, 2. */
export function pages(eighths: number): string {
  const whole = Math.floor(eighths / 8);
  const rest = eighths % 8;
  if (!rest) return String(whole);
  return whole ? `${whole} ${rest}/8` : `${rest}/8`;
}

export type DoodCode = 'SW' | 'W' | 'H' | 'WF' | 'SWF' | '';

/**
 * Day out of days: for each cast member, per day — SW start, W work, H hold (between
 * work days, still on the payroll), WF finish, SWF start and finish the same day.
 * Uses the shared doodCode helper from lib/industry/rules; R/T/WT require explicit data.
 */
export function dayOutOfDays(board: BoardDay[]): Array<{ name: string; cells: DoodCode[]; worked: number }> {
  const names = Array.from(new Set(board.flatMap((d) => d.cast))).sort();
  return names
    .map((name) => {
      const on = board.map((d) => d.cast.includes(name));
      const first = on.indexOf(true);
      const last = on.lastIndexOf(true);
      const cells = on.map((w, i): DoodCode => doodCode(w, i, first, last) as DoodCode);
      return { name, cells, worked: on.filter(Boolean).length };
    })
    .sort((a, b) => b.worked - a.worked || a.name.localeCompare(b.name));
}

/** A rehearsal as the day out of days reads it: its date, the character it is linked to, and its free "Who" line. */
export interface RehearsalCall { date?: string | null; character_id?: string | null; participants?: string | null }

/** The rehearse (R) days: each dated rehearsal day in date order, and per cast member the dates they are called. */
export interface RehearsalDays { dates: string[]; called: Map<string, Set<string>> }

const WHO_SPLIT = /\s*(?:[,;/&+\n]|\band\b)\s*/i;

/**
 * R (rehearse) for the day out of days (owner, 2027-01-01: "add R from rehearsals"). A cast member is called to a rehearsal
 * when the record is linked to their character, or when its Who line names them (a whole name, any case; "Anna and JUNO",
 * "JUNO, TOM"). Only rehearsals with a date count, and only names on the board's cast; T and WT stay out (nothing records
 * travel). The shoot-day cells are not touched: rehearsal days are their own columns.
 */
export function rehearsalDays(rehearsals: readonly RehearsalCall[], cast: readonly string[], nameOfId: ReadonlyMap<string, string>): RehearsalDays {
  const names = new Set(cast);
  const called = new Map<string, Set<string>>();
  const dates = new Set<string>();
  for (const r of rehearsals) {
    const date = (r.date ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const who = new Set<string>();
    const linked = r.character_id ? nameOfId.get(r.character_id) : undefined;
    if (linked && names.has(linked)) who.add(linked);
    for (const part of (r.participants ?? '').split(WHO_SPLIT)) {
      const n = part.trim().toUpperCase();
      if (n && names.has(n)) who.add(n);
    }
    if (!who.size) continue;
    dates.add(date);
    for (const n of who) {
      const set = called.get(n) ?? new Set<string>();
      set.add(date);
      called.set(n, set);
    }
  }
  return { dates: [...dates].sort(), called };
}

/**
 * The Schedule header's line: how many scenes, over how many days. A board where
 * every scene still sits on day 1 has not been split into days yet (the board
 * holds new scenes there until someone schedules them), so it says that rather
 * than "1 shoot day".
 */
export function isUnsplitBoard(scenes: Array<{ shoot_day?: number | null }>): boolean {
  return scenes.length >= 2 && new Set(scenes.map((s) => s.shoot_day ?? 1)).size <= 1;
}

export function scheduleSummary(scenes: Array<{ shoot_day?: number | null }>): string {
  const n = scenes.length;
  const sceneWord = `${n} ${n === 1 ? 'scene' : 'scenes'}`;
  const days = new Set(scenes.map((s) => s.shoot_day ?? 1)).size;
  if (isUnsplitBoard(scenes)) return `${sceneWord} · not split into days yet`;
  return `${sceneWord} · ${days} ${days === 1 ? 'shoot day' : 'shoot days'}`;
}

/** The call sheets panel's note for a board nobody has split into days: it would offer one "Day 1" sheet for every scene. */
export function unsplitCallSheetNote(scenes: Array<{ shoot_day?: number | null }>): string | null {
  return isUnsplitBoard(scenes) ? 'Every scene is still on day 1, so there is one sheet for all of them. Split the board into shoot days in the Schedule first and each day gets its own sheet.' : null;
}
