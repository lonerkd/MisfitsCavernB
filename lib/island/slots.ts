// Contextual keys by meaning, for zone controls only (owner, 2026-12-12:
// Q–P switches apps, 1–9 controls the hovered/selected thing). A stage —
// a whole page describing itself — cannot publish direct controls at all
// (see PillStageDescriptor); only a hovered/focused thing (a zone) may
// claim a digit for the control that acts on that thing. The grammar
// itself lives in the keymap registry (lib/island/keymap.ts); this file
// is the assignment rule the deck and the coverage reference share.

import { CONTROL_KEYS, SLOT_KEYS, type PillSlot } from './keymap';

export { CONTROL_KEYS, SLOT_KEYS };
export type { PillSlot };

/**
 * The deck key a keyboard event means. Search is the physical backquote key, shown as ~: the unshifted
 * key reports ` and Shift reports ~, while some layouts report another character altogether. The code
 * names the place on the keyboard, so all of those presses land in the same place. Shifted digits
 * report symbols (! @ # …) on many layouts, so the physical Digit1–Digit0 codes name the digit too —
 * that is what makes the Shift+1–9 overflow row reachable.
 */
export function deckKeyForEvent(e: { code?: string; key?: string }): string {
  if (e.code === 'Backquote' || e.key === '`' || e.key === '~') return '~';
  const digit = /^Digit([0-9])$/.exec(e.code ?? '');
  if (digit) return digit[1];
  return (e.key ?? '').toLowerCase();
}

export interface DeckKey {
  key: string;
  /** The Shift overflow row (controls past the ninth). */
  shift: boolean;
}

/**
 * The deck key of each contextual control, in the order given: a control
 * with a verb slot takes that verb's digit (the first to claim a digit
 * keeps it; a second claimant falls back to the free digits), the rest
 * fill the digits nobody claimed, and anything past nine lands on the
 * Shift row in the same order. Undefined when both rows have run out:
 * the control is still there to click, only without a key. `verbKeys`
 * is the person's resolved grammar (house by default).
 */
export function assignDeckKeys(
  items: ReadonlyArray<{ slot?: PillSlot }>,
  verbKeys: Record<PillSlot, string> = SLOT_KEYS,
): Array<DeckKey | undefined> {
  const out: Array<DeckKey | undefined> = new Array(items.length).fill(undefined);
  const claimed = new Set<string>();
  items.forEach((it, i) => {
    const k = it.slot ? verbKeys[it.slot] : undefined;
    if (k && !claimed.has(k)) { out[i] = { key: k, shift: false }; claimed.add(k); }
  });
  const free = CONTROL_KEYS.filter((k) => !claimed.has(k));
  const overflow = [...CONTROL_KEYS];
  items.forEach((_, i) => {
    if (out[i] !== undefined) return;
    const k = free.shift();
    if (k) { out[i] = { key: k, shift: false }; return; }
    const s = overflow.shift();
    if (s) out[i] = { key: s, shift: true };
  });
  return out;
}

/** The key of each control as written (coverage reference): Shift-row controls read as their digit with a ⇧. */
export function assignKeys(
  items: ReadonlyArray<{ slot?: PillSlot }>,
  verbKeys: Record<PillSlot, string> = SLOT_KEYS,
): Array<string | undefined> {
  return assignDeckKeys(items, verbKeys).map((d) => (d ? `${d.shift ? '⇧' : ''}${d.key}` : undefined));
}
