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
// FACT_SOURCES says, for every fact these reads return, which read it comes
// from, who makes it (the script reader, a person, or the suite counting what
// people made) and what it means, so two facts with the same name can never be
// mistaken for each other again (`locations` is the places list in one read
// and the places the script names in the other).

import { supabase } from '@/lib/supabase/client';
import { fetchProjectSignals, PROGRESS_EVENT } from '@/lib/supabase/progress';
import type { ProjectSignals } from '@/lib/os/progress';
import { EMPTY_CONTEXT, type Answers, type BriefValue, type ProjectContext } from '@/lib/brief/core';

/** Announced after any brief answer changes, so every open view re-reads. */
export const BRIEF_EVENT = 'mc:brief-changed';

/** A settled read is reused for this long. */
export const FACTS_TTL_MS = 5_000;
/** A fresh ask still joins a read that started this recently (the same change, seen by several panels). */
export const FACTS_JOIN_MS = 300;

interface Entry { started: number; settled: number | null; promise: Promise<unknown> }
const reads = new Map<string, Entry>();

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

/** The project's progress signals (public.project_progress); null when the caller can't see the project. */
export function readSignals(projectId: string, opts: ReadOptions = {}): Promise<ProjectSignals | null> {
  listen();
  return shared(`${projectId}|signals`, () => fetchProjectSignals(projectId), !!opts.fresh);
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

/** Who makes a fact: the script reader, a person deciding or typing it, or the suite counting what people made. */
export type FactOrigin = 'script' | 'person' | 'count';

export interface FactSource {
  read: 'project_progress' | 'project_context';
  origin: FactOrigin;
  means: string;
}

const progress = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_progress', origin, means });
const context = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_context', origin, means });

/**
 * Every fact the two reads return, with where it comes from and what it
 * means. Typed over both shapes, so a new fact cannot be added to either
 * read without saying what it is.
 */
export const FACT_SOURCES: {
  signals: Record<keyof ProjectSignals, FactSource>;
  context: Record<keyof ProjectContext, FactSource>;
} = {
  signals: {
    status: progress('person', 'The phase the project is in (moved by its owner)'),
    project_type: progress('person', 'The project’s format, chosen at creation'),
    format: progress('count', 'The format’s phase names and the phases and milestones it skips'),
    visibility: progress('person', 'Who can see the project'),
    unlock_all: progress('person', 'The owner opened every tool'),
    logline: progress('person', 'A logline of at least ten characters is written'),
    scripts: progress('count', 'Scripts with any text'),
    characters: progress('script', 'Character rows the reader found, summed over the project’s scripts'),
    scenes: progress('script', 'Scenes in the scene list (not removed)'),
    scenes_wrapped: progress('person', 'Scenes marked wrapped'),
    scenes_read: progress('person', 'Scenes the team has table-read'),
    documents: progress('count', 'Paperwork rows the viewer can see'),
    documents_done: progress('person', 'Paperwork rows marked done'),
    documents_open: progress('person', 'Paperwork rows still needed or pending'),
    beats: progress('person', 'Story beats'),
    media: progress('count', 'Files in the project’s library'),
    media_shared: progress('person', 'Library files shared with the crew'),
    crew: progress('count', 'Crew rows, invited or confirmed'),
    crew_confirmed: progress('person', 'Crew who confirmed'),
    castings: progress('person', 'Casting rows (a person cast in a role)'),
    cast_roles: progress('script', 'Characters who appear in at least one scene'),
    cast_roles_cast: progress('person', 'Characters in a scene who have a casting'),
    shots: progress('person', 'Shots on the shot list'),
    call_sheets: progress('person', 'Call sheets with a shoot date'),
    call_sheets_issued: progress('person', 'Call sheets sent'),
    locations: progress('person', 'Places on the Locations list'),
    locations_confirmed: progress('person', 'Places on the list marked confirmed'),
    permits_open: progress('person', 'Places whose permit is needed or applied for'),
    shoot_start: progress('person', 'The first dated call sheet'),
    shoot_end: progress('person', 'The last dated call sheet'),
    breakdown_elements: progress('person', 'Breakdown elements'),
    revisions: progress('person', 'Locked script revisions'),
    tasks: progress('person', 'Checklist tasks'),
    tasks_done: progress('person', 'Checklist tasks done'),
    budget_lines: progress('person', 'Budget lines'),
    budget_approved: progress('person', 'The owner approved the budget'),
    milestones: progress('person', 'Timeline items'),
    cuts: progress('person', 'Cuts uploaded'),
    cuts_locked: progress('person', 'Cuts the owner locked'),
    post_notes: progress('person', 'Notes on cuts'),
    post_notes_open: progress('person', 'Notes on cuts not yet resolved'),
    stages: progress('person', 'Finishing stages'),
    stages_done: progress('person', 'Finishing stages done with nothing blocking them'),
    deliverables: progress('person', 'Deliverables'),
    deliverables_done: progress('person', 'Deliverables done with nothing blocking them'),
    finish: progress('count', 'Each finishing step with what still blocks it'),
    campaigns: progress('person', 'Promotion campaigns'),
    festivals_submitted: progress('person', 'Festival entries submitted or accepted'),
    portfolio: progress('person', 'Portfolio entries made from the project'),
  },
  context: {
    scenes: context('script', 'Scenes in the scene list (not removed)'),
    exteriors: context('script', 'Scenes whose heading is exterior or interior/exterior'),
    night_exteriors: context('script', 'Exterior scenes set at night'),
    locations: context('script', 'Different places the scene headings name (not the Locations list)'),
    scenes_with_refs: context('person', 'Scenes with at least one reference attached'),
    shoot_days: context('person', 'Call sheets, dated or not'),
    characters: context('script', 'Different character names the reader found across the scripts'),
    cast: context('person', 'Different characters with a casting'),
    crafts: context('person', 'The crafts of the confirmed crew'),
    crew: context('person', 'Confirmed crew'),
    viewers: context('person', 'Confirmed crew who only view'),
    breakdown: context('person', 'Breakdown elements per category'),
    channels: context('person', 'The project’s Lounge channels'),
    budget: context('person', 'The budget lines’ total'),
  },
};
