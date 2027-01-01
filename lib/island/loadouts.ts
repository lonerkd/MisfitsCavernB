// Loadouts & duets: the Map's hot set (ISLAND-SWITCHING.md slice 4).
// Owner doctrine, 2026-12-11: switching tiers — bounce (MRU), hot set
// (pinned loadout, fixed slots that never reorder themselves), cold jump
// (the Map floorplan). A duet is a saved split pair, a first-class place:
// two homes opened beside each other in one press. Device-local like the
// MRU ring — where your hands live is a device fact, not account data.

import { MAP_PLACES, mapPlace, stageGlow } from './places';

export const LOADOUT_KEY = 'mc_place_loadout';
export const DUETS_KEY = 'mc_place_duets';
export const LOADOUT_MAX = 6;
export const DUETS_MAX = 4;

export interface Duet { a: string; b: string }

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const store = (s?: Store): Store | undefined =>
  s ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

const valid = (id: unknown): id is string => typeof id === 'string' && !!mapPlace(id);

/** Pin/unpin one place. Order is the order pinned — slots never move on their own. */
export function togglePin(list: readonly string[], id: string, max = LOADOUT_MAX): string[] {
  if (!valid(id)) return [...list];
  if (list.includes(id)) return list.filter((x) => x !== id);
  return [...list, id].slice(0, max);
}

export function readLoadout(s?: Store): string[] {
  try {
    const st = store(s);
    const parsed: unknown = st ? JSON.parse(st.getItem(LOADOUT_KEY) ?? '[]') : [];
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter(valid))].slice(0, LOADOUT_MAX);
  } catch {
    return [];
  }
}

export function writeLoadout(list: readonly string[], s?: Store): string[] {
  const next = [...new Set(list.filter(valid))].slice(0, LOADOUT_MAX);
  try { store(s)?.setItem(LOADOUT_KEY, JSON.stringify(next)); } catch { /* device storage unavailable */ }
  return next;
}

/** A duet is an unordered pair of distinct places; saving the same pair twice is a no-op. */
export function addDuet(list: readonly Duet[], a: string, b: string, max = DUETS_MAX): Duet[] {
  if (!valid(a) || !valid(b) || a === b) return [...list];
  if (list.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a))) return [...list];
  return [{ a, b }, ...list].slice(0, max);
}

export function removeDuet(list: readonly Duet[], a: string, b: string): Duet[] {
  return list.filter((d) => !((d.a === a && d.b === b) || (d.a === b && d.b === a)));
}

export function readDuets(s?: Store): Duet[] {
  try {
    const st = store(s);
    const parsed: unknown = st ? JSON.parse(st.getItem(DUETS_KEY) ?? '[]') : [];
    if (!Array.isArray(parsed)) return [];
    const out: Duet[] = [];
    for (const d of parsed) {
      if (d && typeof d === 'object' && valid((d as Duet).a) && valid((d as Duet).b) && (d as Duet).a !== (d as Duet).b) {
        out.push({ a: (d as Duet).a, b: (d as Duet).b });
      }
    }
    return out.slice(0, DUETS_MAX);
  } catch {
    return [];
  }
}

export function writeDuets(list: readonly Duet[], s?: Store): Duet[] {
  const next = list.filter((d) => valid(d.a) && valid(d.b) && d.a !== d.b).slice(0, DUETS_MAX);
  try { store(s)?.setItem(DUETS_KEY, JSON.stringify(next)); } catch { /* device storage unavailable */ }
  return next;
}

export const duetLabel = (d: Duet): string =>
  `${mapPlace(d.a)?.label ?? d.a} + ${mapPlace(d.b)?.label ?? d.b}`;

/**
 * A stage preset (3.69): the places where the work is at this lifecycle
 * stage, in the Map's own order, as a hot set to start from. Offered only
 * when nothing is pinned, so it never reorders or replaces a loadout the
 * person made; unknown stages give nothing.
 */
export function stagePreset(stage: string | null | undefined, max = LOADOUT_MAX): string[] {
  const glow = stageGlow(stage);
  return MAP_PLACES.filter((p) => glow.has(p.id)).map((p) => p.id).slice(0, max);
}
