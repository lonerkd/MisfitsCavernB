'use client';

// Guides, wired to the database: how someone works lives in their ui_prefs
// (lib/os/uiPrefs); the guide they chose and whether they hid it live in
// guide_progress — theirs alone, on projects they can open. The steps ticked
// by hand are the PROJECT's (project_guide_ticks): everyone who opens it sees
// the same ones, and those who shape the project tick and untick them.

import { useCallback, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase/client';

export * from './profile';
export * from './guidance';
export * from './steps';
export * from './workflows';
export * from './engine';

export interface GuideProgress {
  /** The chosen guide; null follows the project's format. */
  workflow: string | null;
  done: string[];
  hidden: boolean;
}

export const EMPTY_GUIDE_PROGRESS: GuideProgress = { workflow: null, done: [], hidden: false };

export async function loadGuideProgress(projectId: string): Promise<GuideProgress> {
  const [mine, ticks] = await Promise.all([
    supabase.from('guide_progress').select('workflow, hidden').eq('project_id', projectId).maybeSingle(),
    supabase.from('project_guide_ticks').select('step_key').eq('project_id', projectId),
  ]);
  if (mine.error) throw new Error(mine.error.message);
  if (ticks.error) throw new Error(ticks.error.message);
  return { workflow: mine.data?.workflow ?? null, hidden: mine.data?.hidden ?? false, done: (ticks.data ?? []).map((t) => t.step_key) };
}

/** Tick and untick the project's steps: only the difference between what was and what is now is written. */
export async function saveGuideTicks(userId: string, projectId: string, before: readonly string[], after: readonly string[]): Promise<void> {
  const added = after.filter((id) => !before.includes(id));
  const removed = before.filter((id) => !after.includes(id));
  if (added.length) {
    const { error } = await supabase.from('project_guide_ticks')
      .upsert(added.map((step_key) => ({ project_id: projectId, step_key, ticked_by: userId })), { onConflict: 'project_id,step_key', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  if (removed.length) {
    const { error } = await supabase.from('project_guide_ticks').delete().eq('project_id', projectId).in('step_key', removed);
    if (error) throw new Error(error.message);
  }
}

export async function saveGuideProgress(userId: string, projectId: string, next: GuideProgress, before: GuideProgress = EMPTY_GUIDE_PROGRESS): Promise<void> {
  // The ticks first: a person who may not shape the project is refused here, before their own settings are touched.
  await saveGuideTicks(userId, projectId, before.done, next.done);
  if (next.workflow !== before.workflow || next.hidden !== before.hidden) {
    const { error } = await supabase.from('guide_progress')
      .upsert({ user_id: userId, project_id: projectId, workflow: next.workflow, hidden: next.hidden }, { onConflict: 'user_id,project_id' });
    if (error) throw new Error(error.message);
  }
}

// One store per project and person, shared by every surface that reads the guide (the Next card, the Guide
// panel and the project brain mount side by side): a tick in one is the same state in the others at once,
// never three copies drifting apart until a reload (2026-12-10 audit of #1037).
interface GuideSnapshot { progress: GuideProgress; loaded: boolean }
interface GuideEntry { snapshot: GuideSnapshot; loading: boolean; failed: boolean; listeners: Set<() => void>; unwatch?: () => void }
const guideEntries = new Map<string, GuideEntry>();
const EMPTY_SNAPSHOT: GuideSnapshot = { progress: EMPTY_GUIDE_PROGRESS, loaded: false };

function guideEntry(key: string): GuideEntry {
  let e = guideEntries.get(key);
  if (!e) { e = { snapshot: EMPTY_SNAPSHOT, loading: false, failed: false, listeners: new Set() }; guideEntries.set(key, e); }
  return e;
}
function setGuideEntry(key: string, progress: GuideProgress, loaded?: boolean) {
  const e = guideEntry(key);
  // A fresh snapshot object each change: useSyncExternalStore compares by identity.
  e.snapshot = { progress, loaded: loaded ?? e.snapshot.loaded };
  for (const fn of e.listeners) fn();
}
function loadGuideEntry(key: string, projectId: string, again = false) {
  const e = guideEntry(key);
  if ((e.snapshot.loaded && !e.failed && !again) || e.loading) return;
  e.loading = true;
  loadGuideProgress(projectId)
    .then((p) => { guideEntry(key).failed = false; setGuideEntry(key, p, true); })
    // Loaded-but-failed: surfaces render (empty) rather than spin, and the next mount asks again.
    .catch(() => { guideEntry(key).failed = true; setGuideEntry(key, guideEntry(key).snapshot.progress, true); })
    .finally(() => { guideEntry(key).loading = false; });
}

/**
 * The project's ticks are shared, so another person's tick or untick has to reach this one: the store reads them again when the
 * page comes back into view or back online (a tick made while this tab sat in the background shows the moment it is looked at).
 * One watcher per project and person, while anything reads the guide.
 */
function watchGuideEntry(key: string, projectId: string) {
  const e = guideEntry(key);
  if (e.unwatch) return;
  const again = () => { if (document.visibilityState === 'visible') loadGuideEntry(key, projectId, true); };
  document.addEventListener('visibilitychange', again);
  window.addEventListener('online', again);
  // Another person's tick arrives at once: INSERT only, because Realtime does not filter DELETE events by row security (an
  // untick is read on return, as above). The topic is allowed by the `project:<id>:…` rule in realtime.messages.
  const channel = supabase.channel(`project:${projectId}:guide`, { config: { private: true } })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'project_guide_ticks', filter: `project_id=eq.${projectId}` }, () => loadGuideEntry(key, projectId, true))
    .subscribe();
  e.unwatch = () => { document.removeEventListener('visibilitychange', again); window.removeEventListener('online', again); void supabase.removeChannel(channel); e.unwatch = undefined; };
}

/** This person's guide state on a project, saved as it changes (optimistically). Shared: see above. */
export function useGuideProgress(projectId: string | null | undefined, userId: string | null | undefined) {
  const key = projectId && userId ? `${projectId}|${userId}` : null;
  const subscribe = useCallback((fn: () => void) => {
    if (!key || !projectId) return () => {};
    const e = guideEntry(key);
    e.listeners.add(fn);
    loadGuideEntry(key, projectId);
    if (typeof document !== 'undefined') watchGuideEntry(key, projectId);
    return () => { e.listeners.delete(fn); if (!e.listeners.size) e.unwatch?.(); };
  }, [key, projectId]);
  const getSnapshot = useCallback(() => (key ? guideEntry(key).snapshot : EMPTY_SNAPSHOT), [key]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT);
  const progress = key ? snapshot.progress : EMPTY_GUIDE_PROGRESS;
  const loaded = key ? snapshot.loaded : false;

  const update = useCallback(async (patch: Partial<GuideProgress>) => {
    if (!projectId || !userId || !key) return;
    const before = guideEntry(key).snapshot.progress;
    const next = { ...before, ...patch };
    setGuideEntry(key, next);
    try {
      await saveGuideProgress(userId, projectId, next, before);
    } catch (e) {
      if (guideEntry(key).snapshot.progress === next) setGuideEntry(key, before);
      throw e;
    }
  }, [projectId, userId, key]);

  return { progress, loaded, update };
}
