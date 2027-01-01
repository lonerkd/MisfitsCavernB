// Which of the island's states a person wants, and how it behaves (Settings › Island): kept on the account so it follows
// the person (lib/os/account-prefs), with a copy on this device for the first paint. The state switches switch states off,
// never the island itself: its menu, projects and tools stay, and a state that is off simply never takes the island's shape.
// The dials (near-lean, deck trigger, hints row, typing-dot behaviour and idle)
// are traced to the taskbar's logic — every dial here does the thing it says.
import type { IslandSignals } from './mode';

export type IslandStateKey = 'live' | 'context' | 'activity' | 'caps' | 'typing';
export type IslandStatePrefs = Record<IslandStateKey, boolean>;

/** How the deck opens for a pointer: at once, after a rest (intent), or only on a press. */
export type IslandDeckTrigger = 'hover' | 'intent' | 'click';
/** While typing: shrink to a dot, slim to a pill that still names the place, or stay. */
export type IslandDotBehaviour = 'dot' | 'slim' | 'stay';
/** How long the dot holds after the last key: seconds, or until focus leaves the field. */
export type IslandDotIdle = '2.5' | '6' | 'focus';

export interface IslandDialPrefs {
  /** The island leans in (swells a little) as the pointer comes close. */
  near: boolean;
  /** The Caps Lock hints row under the deck. */
  hints: boolean;
  trigger: IslandDeckTrigger;
  dot: IslandDotBehaviour;
  dotIdle: IslandDotIdle;
}

export type IslandPrefs = IslandStatePrefs & IslandDialPrefs;

export const ISLAND_PREFS_KEY = 'mc_island_states';
export const ISLAND_PREFS_EVENT = 'mc-island-states-change';
export const DEFAULT_ISLAND_PREFS: IslandPrefs = {
  live: true, context: true, activity: true, caps: true, typing: true,
  near: true, hints: true, trigger: 'hover', dot: 'dot', dotIdle: '6',
};

export const ISLAND_STATE_LABELS: Array<{ key: IslandStateKey; label: string; hint: string }> = [
  { key: 'live', label: 'Brief notices', hint: 'Says so for a moment when something is saved, synced or switched.' },
  { key: 'context', label: 'Page controls', hint: 'Shows a page’s own controls when the pointer is on something that has them.' },
  { key: 'activity', label: 'Running things', hint: 'Holds a sprint, a call, music or the offline queue on the island until it ends.' },
  { key: 'caps', label: 'Caps Lock keys', hint: 'Caps Lock opens the deck with every control on a key. Off also stills the Ctrl/Alt key layers.' },
];
// Typing has one control, the "While typing" dial (Dot, Slim, Stay). The old "Dot while typing" switch said the same thing a
// second way, and the two could disagree: the switch off with the dial on Dot left a dial showing Dot on an island that never
// shrank (design upgrade 3.72, island truth). A stored `typing: false` now reads as the dial at Stay.

const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

/** A full set of choices from whatever was stored; anything missing or junk stays at the house default. */
export function toIslandPrefs(raw: unknown): IslandPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_ISLAND_PREFS };
  for (const k of ['live', 'context', 'activity', 'caps', 'typing', 'near', 'hints'] as const) if (r[k] === false) out[k] = false;
  out.trigger = oneOf(r.trigger, ['hover', 'intent', 'click'] as const, DEFAULT_ISLAND_PREFS.trigger);
  out.dot = oneOf(r.dot, ['dot', 'slim', 'stay'] as const, DEFAULT_ISLAND_PREFS.dot);
  out.dotIdle = oneOf(r.dotIdle, ['2.5', '6', 'focus'] as const, DEFAULT_ISLAND_PREFS.dotIdle);
  // One control for typing: a choice made on the old switch lands on the dial, so what the dial shows is what the island does.
  if (!out.typing) { out.typing = true; out.dot = 'stay'; }
  return out;
}

/** The signals the island sees once the person's switches are applied. */
export function applyIslandPrefs(s: IslandSignals, p: IslandStatePrefs & Partial<IslandDialPrefs>): IslandSignals {
  return {
    ...s,
    live: s.live && p.live,
    zone: s.zone && p.context,
    activity: s.activity && p.activity,
    caps: s.caps && p.caps,
    // "Stay" is the dot behaviour's own off: typing never shrinks the island.
    typing: s.typing && p.typing && p.dot !== 'stay',
  };
}

/** Milliseconds the dot holds after the last key; null holds until focus leaves the field. */
export function dotIdleMs(p: Pick<IslandDialPrefs, 'dotIdle'>): number | null {
  return p.dotIdle === 'focus' ? null : p.dotIdle === '2.5' ? 2500 : 6000;
}

/** Whether this device holds a choice of its own (not just the defaults). */
export function hasDeviceIslandPrefs(): boolean {
  try { return localStorage.getItem(ISLAND_PREFS_KEY) !== null; } catch { return false; }
}

export function readIslandPrefs(): IslandPrefs {
  try { return toIslandPrefs(JSON.parse(localStorage.getItem(ISLAND_PREFS_KEY) ?? 'null')); } catch { return { ...DEFAULT_ISLAND_PREFS }; }
}

/** Saves on this device and tells the island at once (the account is saved by the caller). A blocked storage still applies for this page. */
export function writeIslandPrefs(p: IslandPrefs): IslandPrefs {
  const next = toIslandPrefs(p);
  try { localStorage.setItem(ISLAND_PREFS_KEY, JSON.stringify(next)); } catch {}
  window.dispatchEvent(new Event(ISLAND_PREFS_EVENT));
  return next;
}
