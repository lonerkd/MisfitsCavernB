// The project's facts, read once (Project OS slice 1, BACKLOG 3.63).
//
// Before this, each surface fetched the same facts on its own: the phase
// panel (useProjectProgress) and the brain (lib/brain/assemble) each called
// project_progress, the Brief and the brain each read project_brief, and the
// Brief read project_context. On a hub page that was the same read two or
// three times, landing at different moments, so two panels could disagree
// about the same project for a second. Every surface now asks here:
//
// - concurrent asks for the same project ride one request;
// - a read that landed in the last few seconds is reused;
// - an ask made because something changed (`fresh`) never reuses a settled
//   read, only one that started a moment ago (so a burst of panels reacting
//   to the same change still costs one request);
// - a change to the project's progress or brief forgets that project's reads;
// - a failed read is never kept: the next ask tries again.
//
// What each fact these reads return means, and where it comes from, is in
// ./fact-sources (kept out of this module so no page ships the catalogue).

import { supabase } from '@/lib/supabase/client';
import { EMPTY_CONTEXT, type Answers, type BriefValue, type ProjectContext } from '@/lib/brief/core';

/** Announced after any brief answer changes, so every open view re-reads. */
export const BRIEF_EVENT = 'mc:brief-changed';
/** Fired after anything that changes a project's progress, so every panel re-reads it (announceProgressChange). */
export const PROGRESS_EVENT = 'mc-progress-refresh';

/** A settled read is reused for this long. */
export const FACTS_TTL_MS = 5_000;
/** A fresh ask still joins a read that started this recently (the same change, seen by several panels). */
export const FACTS_JOIN_MS = 300;

interface Entry { started: number; settled: number | null; promise: Promise<unknown> }
const reads = new Map<string, Entry>();

/**
 * One shared read under `key` (`<projectId>|<what>`): the readers here, and
 * readSignals in lib/supabase/progress (kept there so pages that only read the
 * brief do not carry the phase engine).
 */
export function sharedFactRead<T>(key: string, load: () => Promise<T>, fresh: boolean): Promise<T> {
  listen();
  return shared(key, load, fresh);
}

function shared<T>(key: string, load: () => Promise<T>, fresh: boolean): Promise<T> {
  const now = Date.now();
  const hit = reads.get(key);
  if (hit) {
    const reusable = hit.settled == null
      ? !fresh || now - hit.started <= FACTS_JOIN_MS
      : !fresh && now - hit.settled < FACTS_TTL_MS;
    if (reusable) return hit.promise as Promise<T>;
  }
  const entry: Entry = { started: now, settled: null, promise: null as unknown as Promise<unknown> };
  const promise = load();
  entry.promise = promise;
  reads.set(key, entry);
  const forget = () => { if (reads.get(key) === entry) reads.delete(key); };
  promise.then(() => { entry.settled = Date.now(); }, forget);
  return promise;
}

/** Forget the reads of one project (something changed), or of every project (sign-out, tests). */
export function forgetProjectFacts(projectId?: string): void {
  if (!projectId) { reads.clear(); return; }
  for (const key of [...reads.keys()]) if (key.startsWith(`${projectId}|`)) reads.delete(key);
}

let listening = false;
function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const onChange = (e: Event) => forgetProjectFacts((e as CustomEvent<{ projectId?: string }>).detail?.projectId);
  window.addEventListener(PROGRESS_EVENT, onChange);
  window.addEventListener(BRIEF_EVENT, onChange);
}

export interface ReadOptions {
  /** Something changed: do not reuse a read that already landed. */
  fresh?: boolean;
}

/** What the suite knows of the project for the Brief (public.project_context). */
export function readContext(projectId: string, opts: ReadOptions = {}): Promise<ProjectContext> {
  listen();
  return shared(`${projectId}|context`, async () => {
    const { data, error } = await supabase.rpc('project_context', { p_project: projectId });
    if (error) throw new Error('Could not read the project');
    return { ...EMPTY_CONTEXT, ...((data ?? {}) as unknown as Partial<ProjectContext>) };
  }, !!opts.fresh);
}

/** The project's brief answers (public.project_brief). */
export function readAnswers(projectId: string, opts: ReadOptions = {}): Promise<Answers> {
  listen();
  return shared(`${projectId}|answers`, async () => {
    const { data, error } = await supabase.from('project_brief').select('question, value').eq('project_id', projectId);
    if (error) throw new Error('Could not load the brief');
    return Object.fromEntries((data ?? []).map((r) => [r.question, r.value as BriefValue]));
  }, !!opts.fresh);
}
