// Stepping between fields from the island (BACKLOG 3.58 IP4): while a field has the keyboard, a horizontal swipe on the
// island moves focus to the next or previous typable field in page order, doing the job of the keyboard's up and down
// arrows in the app's own bar. Pure where it can be; `stepField` is the one function that touches the DOM.

import { isTypingTarget } from './mode';

/** A horizontal swipe: far enough, and clearly more across than down. */
export const SWIPE_MIN_PX = 36;

export function swipeStep(dx: number, dy: number): 1 | -1 | 0 {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1; // swiping left goes forward, as a page turns
}

/** The next index in `count` fields from `from`, wrapping at both ends; -1 when there is nowhere to go. */
export function nextIndex(from: number, step: 1 | -1, count: number): number {
  if (count < 2 || from < 0) return -1;
  return (from + step + count) % count;
}

const visible = (el: HTMLElement) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);

/** Every field a person can type in, in page order: not disabled, read-only or hidden. */
export function typableFields(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('input, textarea, [contenteditable=""], [contenteditable="true"]')).filter((el) => {
    if (!isTypingTarget(el)) return false;
    const f = el as HTMLInputElement;
    return !f.disabled && !f.readOnly && el.getAttribute('aria-hidden') !== 'true' && visible(el);
  });
}

/** Move focus one field on from the focused one. Returns the field now focused, or null if nothing moved. */
export function stepField(root: Document, step: 1 | -1): HTMLElement | null {
  const fields = typableFields(root);
  const at = fields.indexOf(root.activeElement as HTMLElement);
  const to = nextIndex(at, step, fields.length);
  if (to < 0) return null;
  fields[to].focus();
  fields[to].scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  return fields[to];
}
