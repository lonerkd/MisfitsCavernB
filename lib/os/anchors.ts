// Addresses inside a long Studio page. A link to one character or one scene ends in `#<anchor>`; the card carries the same `id`,
// and `useArriveAtAnchor` (lib/hooks) scrolls to it once the list has drawn, opening a collapsed section around it first.
// One pair of helpers, so the link and the card can never disagree about the spelling.

/** A name as it is kept in an id: lower case, letters and digits, one dash between words ("Mara O'Neil" becomes "mara-o-neil"). */
export function anchorSlug(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unnamed';
}

export const characterAnchor = (name: string): string => `character-${anchorSlug(name)}`;
export const sceneAnchor = (sceneId: string): string => `scene-${sceneId}`;

/** The part of the address after `#`, when it starts with `prefix` (client only; null on the server or for another anchor). */
export function hashWithPrefix(prefix: string): string | null {
  if (typeof window === 'undefined') return null;
  const h = decodeURIComponent(window.location.hash.replace(/^#/, ''));
  return h.startsWith(prefix) && h.length > prefix.length ? h : null;
}
