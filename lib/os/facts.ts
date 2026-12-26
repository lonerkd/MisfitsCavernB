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
import { unitFacts } from './unit-facts';
import { applyRuleRows } from './rules/live';

/** Announced after any brief answer changes, so every open view re-reads. */
export const BRIEF_EVENT = 'mc:brief-changed';
/** Fired after anything that changes a project's progress, so every panel re-reads it (announceProgressChange). */
export const PROGRESS_EVENT = 'mc-progress-refresh';

/** A settled read is reused for this long. Long enough to cover the brain, which reads after the page's own reads land
 *  (up to five seconds later); a change made here forgets the read at once, so only other people's changes wait this long. */
export const FACTS_TTL_MS = 15_000;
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

const RULES_KEY = 'rules';

/** The rules were just applied from a state read: a list read within the window needs no request of its own. */
function noteRulesRead(): void {
  const now = Date.now();
  reads.set(RULES_KEY, { started: now, settled: now, promise: Promise.resolve() });
}

/**
 * The admin's edits to the rules, for a read that has no project state (the portfolio's list). The same rows `project_state`
 * carries, in the same order (by key), applied by the same function; one request however many lists ask, and none when a
 * state read applied them in the last FACTS_TTL_MS. A read that fails leaves the rules in force, as before.
 */
export function readPathRules(opts: ReadOptions = {}): Promise<void> {
  return sharedFactRead(RULES_KEY, async () => {
    const { data, error } = await supabase.from('path_rules').select('key, patch, off').order('key');
    if (error || !data) throw new Error('Could not read the rules'); // a failed read is not kept: the next list asks again
    applyRuleRows(data);
  }, !!opts.fresh).catch(() => undefined);
}

/** An admin changed a rule: the next read asks again, and every surface that follows takes the edit at once. */
export function forgetPathRules(): void { reads.delete(RULES_KEY); }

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

/** The counts of the film graph's rows (public.project_state). */
export interface GraphCounts { scenes: number; characters: number; locations: number; shoot_days: number; shots: number; elements: number; items?: number }

/**
 * Everything the project's surfaces read, in one answer (public.project_state): the raw progress signals (turned into
 * `ProjectSignals` by readSignals in lib/supabase/progress), the Brief's context, the brief answers and the graph's counts.
 * `graph` is null only when the server has not got `project_state` yet and the three reads were made apart.
 */
export interface ProjectState {
  signals: unknown;
  context: ProjectContext;
  answers: Answers;
  graph: GraphCounts | null;
  /** The development counts (mood boards, world entries, pitch boards, open job posts, casting candidates, campaigns), or null when the server's answer has none yet. */
  development: Record<string, number> | null;
  /** Documents and signing requests by status, or null when the server's answer has none yet. */
  paperwork: Record<string, number> | null;
  /** Budget lines and their totals, expenses, timesheet hours and whether the budget is approved (`budget_approved` is 0 or 1 here as a boolean), or null when the server's answer has none yet. */
  money: Record<string, number | boolean> | null;
}

/**
 * The server has no `project_state` (the app deployed before the migration was applied). Only that: an error raised inside
 * the function (a renamed table, a timeout) must surface, not send every page back to the old reads unseen.
 */
const missingFunction = (e: { code?: string; message?: string }) =>
  e.code === 'PGRST202' || /could not find the function public\.project_state/i.test(e.message ?? '');

/** Null when the caller cannot see the project. One request, shared by every surface that asks. */
export function readState(projectId: string, opts: ReadOptions = {}): Promise<ProjectState | null> {
  listen();
  return shared(`${projectId}|state`, async () => {
    const { data, error } = await supabase.rpc('project_state', { p_project: projectId });
    if (error) {
      if (!missingFunction(error)) throw new Error('Could not read the project');
      return readStateApart(projectId);
    }
    if (data == null) return null;
    const d = data as unknown as { signals: unknown; context?: Partial<ProjectContext> | null; answers?: Answers | null; graph?: GraphCounts; rules?: unknown; development?: Record<string, number> | null; paperwork?: Record<string, number> | null; money?: Record<string, number | boolean> | null };
    applyRuleRows(d.rules ?? []); // the admin's edits to the rules (Admin › Path), laid over the shipped ones
    if (d.rules !== undefined) noteRulesRead(); // a server without `rules` in the answer applied nothing: the list still asks
    return {
      signals: d.signals,
      context: { ...EMPTY_CONTEXT, ...(d.context ?? {}) },
      answers: d.answers ?? {},
      graph: d.graph ?? null,
      development: d.development ?? null,
      paperwork: d.paperwork ?? null,
      money: d.money ?? null,
    };
  }, !!opts.fresh);
}

/** The same state from the three reads that came before project_state, for a server that does not have it yet (it has no `path_rules` either, so there are no admin edits to apply). */
async function readStateApart(projectId: string): Promise<ProjectState | null> {
  const [progress, context, brief] = await Promise.all([
    supabase.rpc('project_progress', { p_project: projectId }),
    supabase.rpc('project_context', { p_project: projectId }),
    supabase.from('project_brief').select('question, value').eq('project_id', projectId),
  ]);
  if (progress.error) throw new Error('Could not read the project');
  if (progress.data == null) return null; // the caller cannot see the project, as the one read says
  if (context.error || brief.error) throw new Error('Could not read the project');
  return {
    signals: progress.data,
    context: { ...EMPTY_CONTEXT, ...((context.data ?? {}) as unknown as Partial<ProjectContext>) },
    answers: Object.fromEntries((brief.data ?? []).map((r) => [r.question, r.value as BriefValue])),
    graph: null,
    development: null,
    paperwork: null,
    money: null,
  };
}

/** What the suite knows of the project for the Brief (public.project_context), from the one state read. */
export async function readContext(projectId: string, opts: ReadOptions = {}): Promise<ProjectContext> {
  const state = await readState(projectId, opts);
  if (!state) return EMPTY_CONTEXT;
  return { ...state.context, ...(await readUnitFacts(projectId, opts)) };
}

/** The things the project keeps, measured in the format's own unit (lib/os/unit-facts). A failed read adds nothing. */
async function readUnitFacts(projectId: string, opts: ReadOptions): Promise<Partial<ProjectContext>> {
  try {
    return await shared(`${projectId}|unit-facts`, async () => {
      const { data, error } = await supabase.from('project_items').select('kind, fields').eq('project_id', projectId);
      if (error) throw new Error(error.message);
      return unitFacts((data ?? []) as Array<{ kind: string; fields: unknown }>);
    }, !!opts.fresh);
  } catch {
    return {};
  }
}

/** The project's brief answers (public.project_brief), from the one state read. */
export async function readAnswers(projectId: string, opts: ReadOptions = {}): Promise<Answers> {
  try {
    return (await readState(projectId, opts))?.answers ?? {};
  } catch {
    throw new Error('Could not load the brief');
  }
}

/** The counts of the project's film graph; null when the server has not got project_state yet or the project is not visible. */
export async function readGraph(projectId: string, opts: ReadOptions = {}): Promise<GraphCounts | null> {
  return (await readState(projectId, opts))?.graph ?? null;
}
