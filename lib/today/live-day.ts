// The director's live day (BACKLOG 3.51, slice 19): one calm, read-only view of a shoot day for a phone. Where the day stands
// in one sentence, whether the pages are on pace, the scene being shot now with its shots planned, shot and covered, and what is
// left. Pure: the page reads the same rows On set reads (through RLS) and passes them in; nothing here writes or guesses.

import { coverage as forecast, type Coverage } from '@/lib/studio/coverage';
import { coverage as lineCoverage, type ScriptTake } from '@/lib/studio/lined-script';
import { dayClock, dayStatus, eighthsOf, formatMinutes, plannedWrapAt, type DayPhase } from '@/lib/studio/onset';
import { dayOfSheet, scenesOnShootDay } from '@/lib/film/on-day';

export interface LiveSheet { id: string; shoot_day: number; shoot_day_id?: string | null; shoot_date: string | null; estimated_wrap: string | null }
export interface LiveScene { id: string; scene_number: number; heading: string | null; title: string; est_duration: string | null; status: string | null; shoot_day: number | null; shoot_day_id?: string | null }
export interface LiveShot { id: string; scene_id: string; shot_number: string; order_index: number | null; status: string | null }

export interface LiveDayInput {
  sheet: LiveSheet;
  clockRows: Array<{ kind: string; at: string }>;
  /** The project's scenes; the day's are those linked to the sheet's day (by number where a scene has no link). */
  scenes: LiveScene[];
  shots: LiveShot[];
  /** The script supervisor's takes (`scriptNotes` records). */
  takes: ScriptTake[];
  /** How many lined lines each scene has (scene id → count), when the script has been read; a scene without one shows no gap count. */
  lineCounts?: Record<string, number>;
  now: Date;
  /** A moment as the person reads time; defaults to the device's 24-hour HH:MM. */
  timeOf?: (d: Date) => string;
}

export interface LiveShotRow { id: string; shot: string; shot_done: boolean; covered: boolean; omitted: boolean }

export interface LiveSceneRow {
  id: string;
  scene_number: number;
  heading: string;
  eighths: number;
  planned: number;
  covered: number;
  /** The coverage forecast says the running order will not reach this scene's remaining shots. */
  atRisk: boolean;
}

export interface LiveSceneNow extends LiveSceneRow {
  shots: LiveShotRow[];
  /** Lines of the scene no circled take covers; null when the scene's lines are not known. */
  uncoveredLines: number | null;
}

export interface LiveDay {
  phase: DayPhase;
  /** The day's state in one sentence. */
  state: string;
  /** "On pace" or "About 1 4/8 pages behind" / "ahead"; null when there is no planned wrap or crew call to measure against. */
  pace: string | null;
  now: LiveSceneNow | null;
  left: LiveSceneRow[];
  /** The day's scenes are all done. */
  allDone: boolean;
  noScenes: boolean;
  forecast: Coverage;
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const sceneDone = (status: string | null) => status === 'wrapped' || status === 'shot';
const minutesBetween = (a: number, b: number) => Math.max(0, Math.round((b - a) / 60000));

/** 12 → "1 4/8 pages"; 4 → "4/8 page"; 16 → "2 pages". */
export function pagesInWords(eighths: number): string {
  const n = Math.max(0, Math.round(eighths));
  const whole = Math.floor(n / 8);
  const rest = n % 8;
  if (!whole) return `${rest}/8 page`;
  const unit = whole === 1 && !rest ? 'page' : 'pages';
  return rest ? `${whole} ${rest}/8 ${unit}` : `${whole} ${unit}`;
}

/**
 * Pages done against pages planned by now, the planned day taken as linear from crew call to planned wrap with lunch left out. Within
 * half a page either way reads as on pace. Null without a crew call or a planned wrap, or before the camera rolls.
 */
export function paceLine(i: { eighths: number; eighthsDone: number; onSetMinutes: number; plannedMinutes: number | null; phase: DayPhase }): string | null {
  if (i.phase === 'before' || i.phase === 'prep' || !i.plannedMinutes || i.eighths <= 0) return null;
  const fraction = Math.min(1, i.onSetMinutes / i.plannedMinutes);
  const diff = Math.round(i.eighthsDone - i.eighths * fraction);
  if (Math.abs(diff) < 4) return 'On pace';
  return `About ${pagesInWords(Math.abs(diff))} ${diff < 0 ? 'behind' : 'ahead'}`;
}

/** The sheet for the live day: today's, if there is one; else the next dated day, to name in the empty state. */
export function pickLiveSheet<T extends { shoot_day: number; shoot_date: string | null }>(sheets: T[], today: string): { today: T | null; next: T | null } {
  const dated = sheets.filter((s) => s.shoot_date).sort((a, b) => a.shoot_date!.localeCompare(b.shoot_date!) || a.shoot_day - b.shoot_day);
  return { today: dated.find((s) => s.shoot_date === today) ?? null, next: dated.find((s) => s.shoot_date! > today) ?? null };
}

export function liveDay(i: LiveDayInput): LiveDay {
  const timeOf = i.timeOf ?? hhmm;
  const clock = dayClock(i.clockRows);
  const wrapAt = plannedWrapAt(i.sheet.shoot_date, i.sheet.estimated_wrap, clock.call);
  const status = dayStatus(clock, i.now, wrapAt);

  const dayScenes = scenesOnShootDay(i.scenes, dayOfSheet(i.sheet)).sort((a, b) => a.scene_number - b.scene_number);
  const ids = new Set(dayScenes.map((s) => s.id));
  const dayShots = i.shots.filter((s) => ids.has(s.scene_id));
  const cast = forecast({
    now: i.now, clock, toWrapMinutes: status.toWrapMinutes,
    scenes: dayScenes.map((s) => ({ id: s.id, scene_number: s.scene_number, status: s.status })),
    shots: dayShots,
  });
  const risky = new Set(cast.atRisk);

  const takesOf = (shotId: string) => i.takes.filter((t) => t.shot_id === shotId);
  const shotsOf = (sceneId: string) =>
    dayShots.filter((s) => s.scene_id === sceneId).sort((a, b) => (a.order_index ?? 1e9) - (b.order_index ?? 1e9) || a.shot_number.localeCompare(b.shot_number, undefined, { numeric: true }));
  const shotRow = (sh: LiveShot): LiveShotRow => {
    const takes = takesOf(sh.id);
    return { id: sh.id, shot: sh.shot_number, shot_done: sh.status === 'shot' || takes.length > 0, covered: takes.some((t) => t.circle), omitted: sh.status === 'omitted' };
  };
  const row = (s: LiveScene): LiveSceneRow => {
    const shots = shotsOf(s.id).filter((sh) => sh.status !== 'omitted').map(shotRow);
    return {
      id: s.id, scene_number: s.scene_number, heading: (s.heading || s.title || '').trim(), eighths: eighthsOf(s.est_duration),
      planned: shots.length, covered: shots.filter((x) => x.covered).length, atRisk: risky.has(s.scene_number),
    };
  };

  const open = dayScenes.filter((s) => !sceneDone(s.status));
  const current = open[0] ?? null;
  let nowRow: LiveSceneNow | null = null;
  if (current) {
    const lines = i.lineCounts?.[current.id];
    const sceneTakes = i.takes.filter((t) => t.scene_ids?.includes(current.id));
    nowRow = {
      ...row(current),
      shots: shotsOf(current.id).map(shotRow),
      uncoveredLines: lines == null ? null : lineCoverage(lines, sceneTakes).uncovered.reduce((n, r) => n + r.to - r.from + 1, 0),
    };
  }

  const eighths = dayScenes.reduce((n, s) => n + eighthsOf(s.est_duration), 0);
  const eighthsDone = dayScenes.filter((s) => sceneDone(s.status)).reduce((n, s) => n + eighthsOf(s.est_duration), 0);
  const callAt = clock.call ? new Date(clock.call).getTime() : null;
  const plannedMinutes = callAt != null && wrapAt ? minutesBetween(callAt, wrapAt.getTime()) : null;

  return {
    phase: status.phase,
    state: stateSentence(status.phase, status.onSetMinutes, status.overtimeMinutes, wrapAt, clock, timeOf),
    pace: paceLine({ eighths, eighthsDone, onSetMinutes: status.onSetMinutes, plannedMinutes, phase: status.phase }),
    now: nowRow,
    left: open.slice(1).map(row),
    allDone: dayScenes.length > 0 && open.length === 0,
    noScenes: dayScenes.length === 0,
    forecast: cast,
  };
}

function stateSentence(
  phase: DayPhase, onSet: number, over: number, wrapAt: Date | null,
  clock: ReturnType<typeof dayClock>, timeOf: (d: Date) => string,
): string {
  const wrapPart = wrapAt ? (over > 0 ? `, ${formatMinutes(over)} past the planned wrap` : `, wrap planned ${timeOf(wrapAt)}`) : '';
  switch (phase) {
    case 'wrapped': return `Wrapped at ${timeOf(new Date(clock.wrap!))}`;
    case 'lunch': return `At lunch since ${timeOf(new Date(clock.lunch!))}${wrapPart}`;
    case 'shooting': return `Shooting, ${formatMinutes(onSet)} in${wrapPart}`;
    case 'prep': return `Crew called at ${timeOf(new Date(clock.call!))}, not rolling yet${wrapPart}`;
    default: return wrapAt ? `Not started yet, wrap planned ${timeOf(wrapAt)}` : 'Not started yet';
  }
}
