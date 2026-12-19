/**
 * Where focus lands when a sheet or modal opens (owner, Dec 12): the dialog
 * itself, never its close X. Auto-focusing the first focusable put the
 * orange ring on Capture's X on every touch open and made Enter/Space a
 * close button the person never chose. A field the surface deliberately
 * marks `data-autofocus` still takes focus (typing is the point there);
 * otherwise the labelled dialog container does, so a screen reader names
 * the sheet and the first Tab reaches its first control — with the ring,
 * because that Tab is keyboard input (html[data-input], PhoneKeyboard).
 * preventScroll: opening a layer must never scroll the page under it.
 */
export function focusDialogOnOpen(el: HTMLElement | null): void {
  if (!el) return;
  const marked = el.querySelector<HTMLElement>('[data-autofocus]');
  (marked ?? el).focus({ preventScroll: true });
}
