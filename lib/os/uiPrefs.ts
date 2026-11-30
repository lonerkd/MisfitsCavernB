'use client';

// Per-account interface choices (profiles.ui_prefs), private to their owner:
// read and written through get_my_ui_prefs / set_my_ui_prefs.
//   show_all_tools — every tool in every project at once (else phase by phase)
//   seen_tools     — tools whose one-line intro has been read
//   dismissed      — phase suggestions waved off, "<project>:<phase>"
//   guide          — how they work: hours a week, experience, team, depth (lib/guides)
//   theme          — the look of the suite (lib/themes), the same on every device
//   places         — where they last worked on a phone and on a desk (lib/pocket/places)

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { toGuideProfile, type GuideProfile } from '@/lib/guides/profile';
import { toThemeChoice, type ThemeChoice } from '@/lib/themes/themes';
import { toPlaces, type Places } from '@/lib/pocket/places';
import type { Json } from '@/lib/supabase/database.types';

export interface UiPrefs { show_all_tools: boolean; seen_tools: string[]; dismissed: string[]; guide: GuideProfile | null; theme: ThemeChoice | null; places: Places }
export const DEFAULT_UI_PREFS: UiPrefs = { show_all_tools: false, seen_tools: [], dismissed: [], guide: null, theme: null, places: {} };

const EVENT = 'mc:ui-prefs';
let cache: Promise<UiPrefs> | null = null;

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
function toPrefs(raw: unknown): UiPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { show_all_tools: r.show_all_tools === true, seen_tools: strings(r.seen_tools), dismissed: strings(r.dismissed), guide: toGuideProfile(r.guide), theme: r.theme ? toThemeChoice(r.theme) : null, places: toPlaces(r.places) };
}

export function loadUiPrefs(): Promise<UiPrefs> {
  cache ??= (async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) return DEFAULT_UI_PREFS;
    const { data, error } = await supabase.rpc('get_my_ui_prefs');
    // A failed read is not "no preferences": saving a list over it would erase what is stored.
    if (error) throw new Error(error.message);
    return toPrefs(data);
  })().catch((e) => { cache = null; throw e; });
  return cache;
}

/** Save part of the prefs; every open view hears about it. */
export async function saveUiPrefs(patch: Partial<UiPrefs>): Promise<UiPrefs> {
  const { data, error } = await supabase.rpc('set_my_ui_prefs', { p_patch: patch as Json });
  if (error) throw new Error(error.message);
  const next = toPrefs(data);
  cache = Promise.resolve(next);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return next;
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
    const on = (e: Event) => { setPrefs((e as CustomEvent<UiPrefs>).detail); setFailed(false); };
    window.addEventListener(EVENT, on);
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        resetUiPrefs();
        loadUiPrefs().then((p) => { if (alive) { setPrefs(p); setFailed(false); } }).catch(() => { if (alive) setFailed(true); });
      }
    });
    return () => { alive = false; window.removeEventListener(EVENT, on); sub.subscription.unsubscribe(); };
  }, []);
  const save = useCallback((patch: Partial<UiPrefs>) => saveUiPrefs(patch), []);
  return { prefs, loaded, failed, save };
}
