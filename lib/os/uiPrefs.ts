'use client';

// Per-account interface choices (profiles.ui_prefs), private to their owner:
// read and written through get_my_ui_prefs / set_my_ui_prefs.
//   show_all_tools — every tool in every project at once (else phase by phase)
//   seen_tools     — tools whose one-line intro has been read
//   dismissed      — phase suggestions waved off, "<project>:<phase>"
//   guide          — how they work: hours a week, experience, team, depth (lib/guides)
//   guidance       — the guided pass's escapes: off everywhere, muted per project (WF-1, lib/guides/guidance)
//   theme          — the look of the suite (lib/themes), the same on every device
//   places         — where they last worked on a phone and on a desk (lib/pocket/places)
//   island         — which of the island's states are on (lib/island/prefs)
//   breakdown_mode — the editor's breakdown highlighting on or off
//   pairs          — the tool kept beside each project (lib/split/pair), newest first
//   pair_offers    — projects whose "Two panes" offer was answered (lib/split/offer), newest first
//   seen_phases    — the phase each project was last seen in, so an unlock shows once (PhasePanel), newest first
//   read_rate      — the table read's speaking speed, 0.5 to 2 (null: the voice's own pace, 1)
//   lounge_muted   — Lounge channels this person muted (no unread count), channel ids
//   lounge_pinned  — Lounge channels pinned first in their group, channel ids
//   keymap         — Caps-layer rebinding (lib/island/keymap), the same keys on every device
// The five before keymap are copies of what each device also keeps for its first paint: lib/os/account-prefs keeps them in step.

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { toGuideProfile, type GuideProfile } from '@/lib/guides/profile';
import { toGuidancePrefs, DEFAULT_GUIDANCE_PREFS, type GuidancePrefs } from '@/lib/guides/guidance';
import { toThemeChoice, type ThemeChoice } from '@/lib/themes/themes';
import { toPlaces, type Places } from '@/lib/pocket/places';
import { parseKeymapOverrides, type KeymapOverrides } from '@/lib/island/keymap';
import type { Json } from '@/lib/supabase/database.types';
import { toIslandPrefs, type IslandPrefs } from '@/lib/island/prefs';
import { accountChangeFilter } from './auth-change';

export interface PairPref { project: string; path: string }
export interface SeenPhasePref { project: string; phase: number }
/** The device-mirrored ones are null while the account has never held them, so a device's own copy can seed them. */
export interface UiPrefs {
  show_all_tools: boolean; seen_tools: string[]; dismissed: string[]; guide: GuideProfile | null; guidance: GuidancePrefs; theme: ThemeChoice | null; places: Places; keymap: KeymapOverrides | null;
  island: IslandPrefs | null; breakdown_mode: boolean | null; pairs: PairPref[] | null; pair_offers: string[] | null; seen_phases: SeenPhasePref[] | null; read_rate: number | null;
  lounge_muted: string[]; lounge_pinned: string[];
}
export const DEFAULT_UI_PREFS: UiPrefs = {
  show_all_tools: false, seen_tools: [], dismissed: [], guide: null, guidance: DEFAULT_GUIDANCE_PREFS, theme: null, places: {}, keymap: null,
  island: null, breakdown_mode: null, pairs: null, pair_offers: null, seen_phases: null, read_rate: null, lounge_muted: [], lounge_pinned: [],
};

const EVENT = 'mc:ui-prefs';
let cache: Promise<UiPrefs> | null = null;

// The theme last chosen on this page. No response may put an older one back: a save or a read that was already on its way
// answers with what the account held before.
let chosen: ThemeChoice | null = null;
const withChosen = (p: UiPrefs): UiPrefs => (chosen ? { ...p, theme: chosen } : p);
const announce = (p: UiPrefs) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: withChosen(p) })); };

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const objects = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : []);
const toPairs = (v: unknown): PairPref[] | null => (Array.isArray(v)
  ? objects(v).filter((e) => typeof e.project === 'string' && typeof e.path === 'string').map((e) => ({ project: e.project as string, path: e.path as string }))
  : null);
const toSeenPhases = (v: unknown): SeenPhasePref[] | null => (Array.isArray(v)
  ? objects(v).filter((e) => typeof e.project === 'string' && Number.isInteger(e.phase)).map((e) => ({ project: e.project as string, phase: e.phase as number }))
  : null);
export function toPrefs(raw: unknown): UiPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    show_all_tools: r.show_all_tools === true, seen_tools: strings(r.seen_tools), dismissed: strings(r.dismissed), guide: toGuideProfile(r.guide), guidance: toGuidancePrefs(r.guidance), theme: r.theme ? toThemeChoice(r.theme) : null, places: toPlaces(r.places),
    keymap: r.keymap ? parseKeymapOverrides(r.keymap) : null,
    island: r.island && typeof r.island === 'object' ? toIslandPrefs(r.island) : null,
    breakdown_mode: typeof r.breakdown_mode === 'boolean' ? r.breakdown_mode : null,
    pairs: toPairs(r.pairs),
    pair_offers: Array.isArray(r.pair_offers) ? strings(r.pair_offers) : null,
    seen_phases: toSeenPhases(r.seen_phases),
    lounge_muted: strings(r.lounge_muted), lounge_pinned: strings(r.lounge_pinned),
    read_rate: typeof r.read_rate === 'number' && r.read_rate >= 0.5 && r.read_rate <= 2 ? r.read_rate : null,
  };
}

export function loadUiPrefs(): Promise<UiPrefs> {
  cache ??= (async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) return DEFAULT_UI_PREFS;
    const { data, error } = await supabase.rpc('get_my_ui_prefs');
    // A failed read is not "no preferences": saving a list over it would erase what is stored.
    if (error) throw new Error(error.message);
    const prefs = toPrefs(data);
    announce(prefs); // every open view recovers, also one whose own read failed earlier
    return prefs;
  })().catch((e) => { cache = null; throw e; });
  return cache.then(withChosen);
}

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Save part of the prefs; every open view hears about it. Offline, the save waits on this device and is sent when the connection is back. */
export async function saveUiPrefs(patch: Partial<UiPrefs>): Promise<UiPrefs> {
  const { data, error } = await supabase.rpc('set_my_ui_prefs', { p_patch: patch as Json });
  if (error) throw new Error(error.message);
  // Offline, the save waits on this device (lib/offline/write-queue) and the answer is empty: the server merges the keys
  // it is sent over what it holds, so the copy held here, with the patch on top, is what it will hold once the save lands.
  // With nothing read on this page yet there is no copy to build on: answer with the patch over the defaults, but keep no
  // copy and tell no view, so nothing shows defaults the account does not hold; the next read takes what the server has.
  if (data == null && isOffline()) {
    if (!cache) return withChosen({ ...DEFAULT_UI_PREFS, ...patch });
    const held = await cache.catch(() => null);
    if (!held) return withChosen({ ...DEFAULT_UI_PREFS, ...patch });
    const merged: UiPrefs = { ...held, ...patch };
    cache = Promise.resolve(merged);
    announce(merged);
    return withChosen(merged);
  }
  const next = toPrefs(data);
  cache = Promise.resolve(next);
  announce(next);
  return withChosen(next);
}

export const THEME_SAVE_DELAY = 500;
let timer: ReturnType<typeof setTimeout> | null = null;
let send: (() => void) | null = null;
let queue: Promise<unknown> = Promise.resolve();

/** A theme chosen on this device and not (or not yet) saved. */
export function holdTheme(theme: ThemeChoice) { chosen = theme; }

/** Save the theme once the choosing settles (a colour drag is one save); saves go one at a time, so the last choice lands last. */
export function saveTheme(theme: ThemeChoice, onError: (e: unknown) => void) {
  holdTheme(theme);
  if (timer) clearTimeout(timer);
  send = () => {
    if (timer) clearTimeout(timer);
    timer = null; send = null;
    queue = queue.then(() => saveUiPrefs({ theme })).catch((e) => { if (chosen === theme) onError(e); });
  };
  timer = setTimeout(send, THEME_SAVE_DELAY);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => send?.());

/** On sign-out the choice stops being anyone's, and a save still waiting is dropped. */
function forgetTheme() {
  if (timer) clearTimeout(timer);
  timer = null; send = null; chosen = null;
}

/** Forget the cached prefs (on sign-in / sign-out). */
export function resetUiPrefs() { cache = null; }

export function useUiPrefs() {
  const [prefs, setPrefs] = useState<UiPrefs>(DEFAULT_UI_PREFS);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadUiPrefs().then((p) => { if (alive) { setPrefs(p); setFailed(false); setLoaded(true); } }).catch(() => { if (alive) { setFailed(true); setLoaded(true); } });
    const on = (e: Event) => { setPrefs((e as CustomEvent<UiPrefs>).detail); setFailed(false); setLoaded(true); };
    window.addEventListener(EVENT, on);
    const accountChanged = accountChangeFilter();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (accountChanged(event, session)) {
        if (event === 'SIGNED_OUT') forgetTheme();
        resetUiPrefs();
        loadUiPrefs().then((p) => { if (alive) { setPrefs(p); setFailed(false); } }).catch(() => { if (alive) setFailed(true); });
      }
    });
    return () => { alive = false; window.removeEventListener(EVENT, on); sub.subscription.unsubscribe(); };
  }, []);
  const save = useCallback((patch: Partial<UiPrefs>) => saveUiPrefs(patch), []);
  return { prefs, loaded, failed, save };
}
