// Scene numbers that hold (wishlist 4.9). While a script is being written its scenes are numbered 1, 2, 3 in order.
// Once it goes to production, the numbers are LOCKED: each heading carries its number in the text (Fountain's
// `INT. KITCHEN - NIGHT #12#`), so the schedule, the call sheets and the crew's pages keep pointing at the right scene.
// A scene added after that takes the number of the scene before it plus a letter (12A, 12B, and A1 before the first),
// the industry's way, so no other scene's number moves. Unlocking strips the numbers and the scenes count 1, 2, 3 again.
//
// Pure: the editor's Preview, the PDF and the FDX all ask this module, so a number is the same everywhere.

/** Any parsed line: only its kind and text are read. */
export interface NumberedLine { type: string; text: string }

/** A heading's own number: Fountain's `#12A#` at its end. */
const MARKER = /\s*#([\w.-]+)#\s*$/;

export function ownNumber(text: string): string | null {
  const m = text.match(MARKER);
  return m ? m[1] : null;
}

/** The heading without its number. */
export function withoutNumber(text: string): string {
  return text.replace(MARKER, '');
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The letter after `prefix`'s last letter suffix: 12 → 12A, 12A → 12B, 12Z → 12ZA. */
function nextInserted(after: string): string {
  const m = after.match(/^(.*?)([A-Z]*)$/i);
  const base = m?.[1] ?? after;
  const suffix = (m?.[2] ?? '').toUpperCase();
  if (!suffix) return `${base}A`;
  const last = suffix[suffix.length - 1];
  const i = LETTERS.indexOf(last);
  return i >= 0 && i < LETTERS.length - 1 ? `${base}${suffix.slice(0, -1)}${LETTERS[i + 1]}` : `${base}${suffix}A`;
}

/** Before the first locked scene: A1, B1, … (the industry's prefix for scenes added at the top). */
function prefixed(n: number, first: string): string {
  return `${LETTERS[Math.min(n, LETTERS.length - 1)]}${first}`;
}

/**
 * The number of every scene heading, by line index. No heading carries a number: 1, 2, 3 in order. Some do (a locked
 * script): those keep theirs, and the ones that do not take the number before them plus a letter.
 */
export function sceneNumbers(lines: NumberedLine[]): Map<number, string> {
  const heads: number[] = [];
  lines.forEach((l, i) => { if (l.type === 'slug') heads.push(i); });
  const out = new Map<number, string>();
  const own = heads.map((i) => ownNumber(lines[i].text));
  if (!own.some(Boolean)) {
    heads.forEach((i, k) => out.set(i, String(k + 1)));
    return out;
  }
  const firstOwn = own.find(Boolean)!;
  let before: string | null = null;
  let leading = 0;
  heads.forEach((i, k) => {
    const mine = own[k];
    if (mine) { before = mine; out.set(i, mine); return; }
    const n: string = before ? nextInserted(before) : prefixed(leading++, firstOwn);
    if (before) before = n;
    out.set(i, n);
  });
  return out;
}

/** Whether the script's numbers are locked: any heading carries its own. */
export function numbersLocked(lines: NumberedLine[]): boolean {
  return lines.some((l) => l.type === 'slug' && ownNumber(l.text) !== null);
}

/**
 * Lock: write each heading's number into it. A heading that already has one keeps it; a new one gets its letter now,
 * so it holds from here on. `lines` is the parse of `text` (one parsed line per text line).
 */
export function lockSceneNumbers(text: string, lines: NumberedLine[]): string {
  const numbers = sceneNumbers(lines);
  const raw = text.split('\n');
  for (const [i, n] of numbers) {
    if (i >= raw.length || ownNumber(raw[i]) !== null) continue;
    raw[i] = `${raw[i].replace(/\s+$/, '')} #${n}#`;
  }
  return raw.join('\n');
}

/** Unlock: take every heading's number out; the scenes count 1, 2, 3 again. */
export function unlockSceneNumbers(text: string, lines: NumberedLine[]): string {
  const raw = text.split('\n');
  lines.forEach((l, i) => {
    if (l.type === 'slug' && i < raw.length && ownNumber(raw[i]) !== null) raw[i] = withoutNumber(raw[i]);
  });
  return raw.join('\n');
}
