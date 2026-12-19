// The "Two panes" offer on a project page: shown once per project on a wide screen. Remembered on this device for the
// first paint and on the account so it is not offered again on another device (lib/os/account-prefs).
export const OFFER_MIN_WIDTH = 1280;
const PREFIX = 'mc_pair_offer_';
const key = (projectId: string) => `${PREFIX}${projectId}`;

export type OfferAnswer = 'accepted' | 'declined';

export function readOffer(projectId: string): OfferAnswer | null {
  try { const v = localStorage.getItem(key(projectId)); return v === 'accepted' || v === 'declined' ? v : null; } catch { return null; }
}
export function writeOffer(projectId: string, answer: OfferAnswer): void {
  try { localStorage.setItem(key(projectId), answer); } catch { /* blocked: the offer shows again, which is harmless */ }
}
/** Whether to offer: a wide screen, not already in a pane, and not answered yet. */
export function shouldOffer(width: number, inPane: boolean, answer: OfferAnswer | null): boolean {
  return !inPane && width >= OFFER_MIN_WIDTH && answer === null;
}
/** Forgets a project's answer on this device. */
export function forgetOffer(projectId: string): void {
  try { localStorage.removeItem(key(projectId)); } catch { /* blocked */ }
}
/** Every project whose offer this device has answered. */
export function deviceOffers(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX) && readOffer(k.slice(PREFIX.length))) out.push(k.slice(PREFIX.length));
    }
  } catch { /* storage blocked */ }
  return out;
}
