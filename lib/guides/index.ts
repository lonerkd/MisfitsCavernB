'use client';

// Guides, wired to the database: how someone works lives in their ui_prefs
// (lib/os/uiPrefs); the guide they chose and whether they hid it live in
// guide_progress — theirs alone, on projects they can open. The steps ticked
// by hand are the PROJECT's (project_guide_ticks): everyone who opens it sees
// the same ones, and those who shape the project tick and untick them.

import { useCallback, useEffect, useRef, useState } from 'react';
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

/** This person's guide state on a project, saved as it changes (optimistically). */
export function useGuideProgress(projectId: string | null | undefined, userId: string | null | undefined) {
  // Tagged with the project and person it belongs to; anything else is empty until loaded.
  const key = projectId && userId ? `${projectId}|${userId}` : null;
  const [state, setState] = useState<{ key: string; progress: GuideProgress; loaded: boolean } | null>(null);
  const mine = key && state?.key === key ? state : null;
  const progress = mine?.progress ?? EMPTY_GUIDE_PROGRESS;
  const loaded = mine?.loaded ?? false;
  const latest = useRef<{ key: string; progress: GuideProgress } | null>(null);
  const setProgress = useCallback((k: string, p: GuideProgress, isLoaded?: boolean) => {
    latest.current = { key: k, progress: p };
    setState((st) => ({ key: k, progress: p, loaded: isLoaded ?? (st?.key === k && st.loaded) }));
  }, []);

  useEffect(() => {
    if (!projectId || !key) return;
    let alive = true;
    loadGuideProgress(projectId)
      .then((p) => { if (alive) setProgress(key, p, true); })
      .catch(() => { if (alive) setState((st) => ({ key, progress: st?.key === key ? st.progress : EMPTY_GUIDE_PROGRESS, loaded: true })); });
    return () => { alive = false; };
  }, [projectId, key, setProgress]);

  const update = useCallback(async (patch: Partial<GuideProgress>) => {
    if (!projectId || !userId || !key) return;
    const before = latest.current?.key === key ? latest.current.progress : EMPTY_GUIDE_PROGRESS;
    const next = { ...before, ...patch };
    setProgress(key, next);
    try {
      await saveGuideProgress(userId, projectId, next, before);
    } catch (e) {
      setProgress(key, before);
      throw e;
    }
  }, [projectId, userId, key, setProgress]);

  return { progress, loaded, update };
}
