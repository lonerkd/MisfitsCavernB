// Contextual keys by meaning, for zone controls only (owner, 2026-12-11: the island switches,
// workflows control). A stage — a whole page describing itself — cannot publish direct controls
// at all (see PillStageDescriptor); only a hovered/focused thing (a zone) may claim one of these
// keys for the control that acts on that thing. The island's own verbs are not here: W is the
// Map, ~ is search, P switches project, \\ splits, O undoes, 1-5 switch apps.

import { CONTROL_KEYS } from './routes';

export const SLOT_KEYS = {
  create: 'q',
  view: 'r',
  share: 't',
  people: 'y',
  note: 'u',
  live: 'i',
} as const;

export type PillSlot = keyof typeof SLOT_KEYS;

/** Search's silent alias key. It still works, but the deck only ever shows ~. */
export const FIND_ALIAS_KEY = 'e';

/**
 * The deck key a keyboard event means. Search is the physical backquote key, shown as ~: the unshifted
 * key reports ` and Shift reports ~, while some layouts report another character altogether. The code
 * names the place on the keyboard, so all of those presses land in the same place.
 */
export function deckKeyForEvent(e: { code?: string; key?: string }): string {
  if (e.code === 'Backquote' || e.key === '`' || e.key === '~') return '~';
  return (e.key ?? '').toLowerCase();
}

/**
 * The deck key of each contextual control, in the order given: a control with a slot takes its slot's key (the first to claim a key
 * keeps it; a second claimant falls back to the free keys), the rest fill the keys nobody claimed. Undefined when the keys
 * have run out: the control is still there to click, only without a key.
 */
export function assignKeys(items: ReadonlyArray<{ slot?: PillSlot }>): Array<string | undefined> {
  const out: Array<string | undefined> = new Array(items.length).fill(undefined);
  const claimed = new Set<string>();
  items.forEach((it, i) => {
    const k = it.slot ? SLOT_KEYS[it.slot] : undefined;
    if (k && !claimed.has(k)) { out[i] = k; claimed.add(k); }
  });
  const free = CONTROL_KEYS.filter((k) => !claimed.has(k));
  items.forEach((_, i) => { if (out[i] === undefined) out[i] = free.shift(); });
  return out;
}
