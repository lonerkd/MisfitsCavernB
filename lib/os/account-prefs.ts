'use client';

// Choices that follow a person from device to device but that each device also keeps, so the first paint needs no network:
// which island states are on, the editor's breakdown mode, the tool kept beside each project, the answered "Two panes"
// offers and the phase each project was last seen in. The account (profiles.ui_prefs, lib/os/uiPrefs) is the truth; the
// device's copy is read while rendering and brought in line once the account answers (AccountPrefsSync).
//
// How the two meet:
// - a single choice (island, breakdown mode): the account's wins; a device that has one the account never held gives it to
//   the account, so nothing chosen before this existed is lost;
// - a list per project (pairs, offers, seen phases): entries are only ever added or replaced, never taken back, so the two
//   are joined, the account's entry winning for a project both hold.
// A save that fails keeps the device's copy, marks that choice to be given to the account next time (so the account's older
// value does not come back over it) and says so once (AccountPrefsSync listens for ACCOUNT_PREF_FAILED).
// A device remembers whose choices it holds: after someone else signs in on it, its copies are never given to their account.

import { supabase } from '@/lib/supabase/client';
import { loadUiPrefs, saveUiPrefs, type PairPref, type SeenPhasePref, type UiPrefs } from './uiPrefs';

export const ACCOUNT_PREF_FAILED = 'mc:account-pref-failed';
/** The editor's breakdown highlighting, on this device (useDeviceValue). */
export const BREAKDOWN_MODE_KEY = 'mc_breakdown_mode';

export const PAIRS_MAX = 25;
export const PAIR_PATH_MAX = 160;
export const OFFERS_MAX = 60;
export const SEEN_PHASES_MAX = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PATH = /^\/([A-Za-z0-9_?=&%.,:+~-][A-Za-z0-9/_?=&%.,:+~-]*)?$/;

/** Whether the account can hold this project id (the database takes lower-case uuids only). */
export const isAccountProject = (id: string): boolean => UUID.test(id);
/** Whether the account can hold this pane path (the same shape the database checks). */
export const isAccountPath = (path: string): boolean => path.length <= PAIR_PATH_MAX && PATH.test(path);

/** The pair for `project` put first, any older one dropped, the list kept short. */
export function withPair(list: readonly PairPref[], project: string, path: string): PairPref[] {
  return [{ project, path }, ...list.filter((p) => p.project !== project)].slice(0, PAIRS_MAX);
}
/** `project` put first among the answered offers. */
export function withOffer(list: readonly string[], project: string): string[] {
  return [project, ...list.filter((p) => p !== project)].slice(0, OFFERS_MAX);
}
/** The phase `project` was last seen in, put first. */
export function withSeenPhase(list: readonly SeenPhasePref[], project: string, phase: number): SeenPhasePref[] {
  return [{ project, phase }, ...list.filter((p) => p.project !== project)].slice(0, SEEN_PHASES_MAX);
}

/**
 * The account's list joined with what this device holds: every project the account has keeps the account's entry (in the
 * account's order), then the device's other projects. `changed` says whether the account is missing anything.
 */
export function joinByProject<T extends { project: string }>(account: readonly T[] | null, device: readonly T[], max: number): { list: T[]; changed: boolean } {
  const have = new Set((account ?? []).map((e) => e.project));
  const extra = device.filter((e) => !have.has(e.project));
  const list = [...(account ?? []), ...extra].slice(0, max);
  return { list, changed: account === null ? device.length > 0 : list.some((e) => !have.has(e.project)) };
}

const DIRTY = 'mc_account_unsaved';
const OWNER = 'mc_account_device_owner';
function readList(key: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
}
/** The choices whose last save did not reach the account: the device's copy is the newer one. */
export function unsavedKeys(): Set<string> { return new Set(readList(DIRTY)); }
function markUnsaved(keys: string[], on: boolean) {
  const set = unsavedKeys();
  for (const k of keys) if (on) set.add(k); else set.delete(k);
  try { if (set.size) localStorage.setItem(DIRTY, JSON.stringify([...set])); else localStorage.removeItem(DIRTY); } catch { /* blocked */ }
}
/** Whose choices this device holds (the last account it was brought in line with), or null before the first. */
export function deviceOwner(): string | null { try { return localStorage.getItem(OWNER); } catch { return null; } }
export function setDeviceOwner(userId: string) {
  try { if (localStorage.getItem(OWNER) !== userId) { localStorage.setItem(OWNER, userId); localStorage.removeItem(DIRTY); } } catch { /* blocked */ }
}

function failed() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ACCOUNT_PREF_FAILED));
}

const signedIn = async () => { try { return !!(await supabase.auth.getSession()).data.session; } catch { return false; } };

/** Saves part of the account's prefs; a failure is announced (the device keeps its copy either way). Signed out, the device's copy is all there is. */
export async function saveAccountPrefs(patch: Partial<UiPrefs>): Promise<boolean> {
  if (!(await signedIn())) return true;
  const keys = Object.keys(patch);
  try { await saveUiPrefs(patch); markUnsaved(keys, false); return true; } catch { markUnsaved(keys, true); failed(); return false; }
}

// Read-modify-write of the account's lists, one at a time so two quick writes on this page do not drop each other.
let queue: Promise<unknown> = Promise.resolve();
function update(key: keyof UiPrefs, build: (prefs: UiPrefs) => Partial<UiPrefs> | null): Promise<boolean> {
  const next = queue.then(async () => {
    if (!(await signedIn())) return true;
    let prefs: UiPrefs;
    try { prefs = await loadUiPrefs(); } catch { markUnsaved([key], true); failed(); return false; }
    const patch = build(prefs);
    return patch ? saveAccountPrefs(patch) : true;
  });
  queue = next.catch(() => undefined);
  return next;
}

export function rememberPair(project: string, path: string): Promise<boolean> {
  if (!isAccountProject(project) || !isAccountPath(path)) return Promise.resolve(true);
  return update('pairs', (p) => (p.pairs?.[0]?.project === project && p.pairs[0].path === path ? null : { pairs: withPair(p.pairs ?? [], project, path) }));
}
export function rememberOffer(project: string): Promise<boolean> {
  if (!isAccountProject(project)) return Promise.resolve(true);
  return update('pair_offers', (p) => (p.pair_offers?.includes(project) ? null : { pair_offers: withOffer(p.pair_offers ?? [], project) }));
}
export function rememberSeenPhase(project: string, phase: number): Promise<boolean> {
  if (!isAccountProject(project) || !Number.isInteger(phase) || phase < 0 || phase > 50) return Promise.resolve(true);
  return update('seen_phases', (p) => (p.seen_phases?.find((e) => e.project === project)?.phase === phase ? null : { seen_phases: withSeenPhase(p.seen_phases ?? [], project, phase) }));
}
