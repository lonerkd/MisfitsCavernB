// A track on the Sound timeline and a cue on the music cue sheet are two records (BACKLOG 3.51): the track is what the scenes
// play, the cue is what the production has to clear. They share a title, so a track takes the licence state of the cue that
// carries its title; where two cues share one, the worse state shows. Pure: the timeline hands over what it already read.
import { LICENCE_LABEL, isUsable, type Cue, type LicenceStatus } from '@/lib/studio/cues';

/** How much a state stands in the way of locking the picture; the worst of several shows. */
const SEVERITY: Record<LicenceStatus, number> = { denied: 5, needed: 4, requested: 3, negotiating: 2, cleared: 1, original: 0 };

export interface TrackLicence {
  status: LicenceStatus;
  label: string;
  /** The CSS colour token the state reads in (never a literal colour). */
  tone: 'var(--danger)' | 'var(--warn)' | 'var(--ok)';
}

export const titleKey = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export function licenceTone(status: LicenceStatus): TrackLicence['tone'] {
  if (status === 'denied') return 'var(--danger)';
  return isUsable({ status }) ? 'var(--ok)' : 'var(--warn)';
}

/** Each track's licence, keyed by track id; a track no cue names has none. */
export function trackLicences(tracks: ReadonlyArray<{ id: string; title: string }>, cues: ReadonlyArray<Pick<Cue, 'title' | 'status'>>): Map<string, TrackLicence> {
  const worst = new Map<string, LicenceStatus>();
  for (const c of cues) {
    const k = titleKey(c.title);
    if (!k) continue;
    const prev = worst.get(k);
    if (!prev || SEVERITY[c.status] > SEVERITY[prev]) worst.set(k, c.status);
  }
  const out = new Map<string, TrackLicence>();
  for (const t of tracks) {
    const status = worst.get(titleKey(t.title));
    if (status) out.set(t.id, { status, label: LICENCE_LABEL[status], tone: licenceTone(status) });
  }
  return out;
}
