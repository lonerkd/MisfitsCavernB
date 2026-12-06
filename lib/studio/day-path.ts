// The shoot day's path: what to do next on a day, read from what the suite already knows about it (the issued call sheet,
// who has seen it, the clock the crew tap, the day's scenes, the card offloads, the hours logged). A step is done because
// the data says so, never by a hand tick. Pure: `OnSetView` draws it, `docs` and tests read it.
import type { DayClock } from './onset';

export type DayStepId = 'sheet' | 'seen' | 'call' | 'rolling' | 'scenes' | 'wrap' | 'backup' | 'hours';
export type DayStepPlace = 'schedule' | 'offload' | 'money' | null;

export interface DayFacts {
  /** The call sheet has gone out to the crew. */
  issued: boolean;
  /** Whether the viewer has a call on this day, and has acknowledged the sheet; null when they have no call. */
  seen: boolean | null;
  clock: DayClock;
  scenes: { done: number; total: number };
  /** Card offloads logged for this day, how many still wait for a checksum, and how many older entries carry no date (they cannot prove this day). */
  offloads: { total: number; pending: number; undated?: number };
  /** Whether the viewer has logged hours on the day's date; null when they are not crew (owners and guests log nothing). */
  hoursLogged: boolean | null;
}

export interface DayStep { id: DayStepId; title: string; detail: string; done: boolean; place: DayStepPlace }
export interface DayPath { steps: DayStep[]; current: DayStep | null; done: number }

/**
 * The offloads that belong to a shoot day: the entries dated that day. An entry with no date (logged before offloads were dated)
 * cannot prove any day, so it is counted apart; a day with no date counts every entry.
 */
export function offloadsOn(entries: Array<Record<string, unknown>>, date: string | null): { total: number; pending: number; undated: number } {
  const mine = date ? entries.filter((e) => e.date === date) : entries;
  const undated = date ? entries.filter((e) => typeof e.date !== 'string' || !e.date).length : 0;
  return { total: mine.length, pending: mine.filter((e) => e.status === 'pending').length, undated };
}

/** Today's date on this device, as YYYY-MM-DD (a card offloaded on set is dated the day it was offloaded). */
export function todayLocal(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function dayPath(f: DayFacts): DayPath {
  const wrapped = f.clock.wrap !== null;
  const allScenes = f.scenes.total > 0 && f.scenes.done >= f.scenes.total;
  const steps: DayStep[] = [
    { id: 'sheet', title: 'Send the call sheet', done: f.issued, place: 'schedule',
      detail: f.issued ? 'The crew has it.' : 'Issue it so everyone sees the call, the location and the safety details.' },
  ];
  if (f.seen !== null) {
    steps.push({ id: 'seen', title: 'Read your call', done: f.seen, place: null,
      detail: f.seen ? 'You have acknowledged it.' : 'Open the day and acknowledge the sheet so the office knows you have it.' });
  }
  steps.push(
    { id: 'call', title: 'Crew call', done: f.clock.call !== null, place: null, detail: f.clock.call ? 'Stamped.' : 'Tap Crew call when the crew is on set.' },
    { id: 'rolling', title: 'First roll', done: f.clock.rolling !== null, place: null, detail: f.clock.rolling ? 'Stamped.' : 'Tap Rolling at the first take.' },
    { id: 'scenes', title: 'Wrap the day’s scenes', done: allScenes, place: null,
      detail: f.scenes.total === 0 ? 'No scenes are on this day yet.' : allScenes ? 'Every scene is wrapped.' : `${f.scenes.done} of ${plural(f.scenes.total, 'scene')} wrapped.` },
    { id: 'wrap', title: 'Call the wrap', done: wrapped, place: null, detail: wrapped ? 'Stamped.' : 'Tap Wrap when the last shot is done.' },
    { id: 'backup', title: 'Back up the cards', done: f.offloads.total > 0 && f.offloads.pending === 0, place: 'offload',
      detail: f.offloads.total === 0
        ? (f.offloads.undated ? `No card is logged for this day. ${plural(f.offloads.undated, 'older entry', 'older entries')} carry no date, so they cannot count: date them in the offload record.` : 'Log each card in the offload record, and verify its checksum.')
        : f.offloads.pending === 0 ? `${plural(f.offloads.total, 'card')} logged and verified.` : `${f.offloads.pending} of ${plural(f.offloads.total, 'card')} still wait for a checksum.` },
  );
  if (f.hoursLogged !== null) {
    steps.push({ id: 'hours', title: 'Log your hours', done: f.hoursLogged, place: 'money',
      detail: f.hoursLogged ? 'Your hours for the day are in.' : 'Add today’s hours so they can be approved.' });
  }
  // The first step still open is the day's current one; the end of the day (cards, hours) comes after the wrap step, so it cannot jump the queue.
  const current = steps.find((x) => !x.done) ?? null;
  return { steps, current, done: steps.filter((s) => s.done).length };
}
