'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { awaitOSUser } from '@/lib/os';
import { parseScript, type ScriptFormat } from '@/lib/scriptos/parser';
import { timeScript } from '@/lib/scriptos/timing';
import { scanScript } from './parsers';
import { loadReadingContext } from '@/lib/studio/reading-context';
import type { Json } from '@/lib/supabase/database.types';
import {
  EMPTY_CONTEXT, implications, nextMoves, resolveQuestions, type Answers, type BriefQuestion, type BriefValue,
  type ChannelPreset, type Implications, type Move, type ProjectContext, type ScriptFacts,
} from './core';
import type { Phase } from '@/lib/os/phases';
import { BRIEF_EVENT, readAnswers, readContext, type ReadOptions } from '@/lib/os/facts';

export * from './core';
export { FORMAT_OVERRIDES } from './formats';
export { scanScript } from './parsers';
export { sceneList } from './script';

/** Announced after any answer changes, so every open view re-reads (defined with the shared fact reads). */
export { BRIEF_EVENT };

let catalogue: Promise<BriefQuestion[]> | null = null;
/** The question catalogue (public.brief_questions), read once per session. */
export function loadQuestions(): Promise<BriefQuestion[]> {
  catalogue ??= (async () => {
    const { data, error } = await supabase.from('brief_questions').select('*').order('position');
    if (error) { catalogue = null; throw new Error('Could not load the brief'); }
    return (data ?? []).map((r) => ({
      ...r,
      phase: r.phase as Phase,
      kind: r.kind as BriefQuestion['kind'],
      options: (Array.isArray(r.options) ? r.options : []) as unknown as BriefQuestion['options'],
      ask_when: (r.ask_when && typeof r.ask_when === 'object' ? r.ask_when : {}) as BriefQuestion['ask_when'],
      min_value: r.min_value == null ? null : Number(r.min_value),
      max_value: r.max_value == null ? null : Number(r.max_value),
    }));
  })();
  return catalogue;
}

/** Forget the cached catalogue (after an admin changes it). */
export function resetQuestions(): void { catalogue = null; }

let presets: Promise<ChannelPreset[]> | null = null;
export function loadChannelPresets(): Promise<ChannelPreset[]> {
  presets ??= (async () => {
    const { data, error } = await supabase.from('channel_presets').select('*').order('position');
    if (error) { presets = null; throw new Error('Could not load channel suggestions'); }
    return (data ?? []) as ChannelPreset[];
  })();
  return presets;
}

/** The project's answers, through the shared fact reads (lib/os/facts). */
export function loadAnswers(projectId: string, opts?: ReadOptions): Promise<Answers> {
  return readAnswers(projectId, opts);
}

/** Answer a question (null clears it). */
export async function saveAnswer(projectId: string, question: string, value: BriefValue | null) {
  const { error } = value == null || (Array.isArray(value) && value.length === 0)
    ? await supabase.from('project_brief').delete().eq('project_id', projectId).eq('question', question)
    : await supabase.from('project_brief').upsert({ project_id: projectId, question, value: value as NonNullable<Json> }, { onConflict: 'project_id,question' });
  if (error) throw new Error(error.code === '42501' ? 'Only the owner and contributors can change the brief' : error.message);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(BRIEF_EVENT, { detail: { projectId } }));
}

/** What the suite knows of the project, through the shared fact reads (lib/os/facts). */
export function loadContext(projectId: string, opts?: ReadOptions): Promise<ProjectContext> {
  return readContext(projectId, opts);
}

/** The project's latest script, measured like the editor does. */
export async function loadScriptFacts(projectId: string, format: string | null): Promise<ScriptFacts | null> {
  const [{ data: script }, { data: fmt }] = await Promise.all([
    supabase.from('scripts').select('id, content').eq('project_id', projectId).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
    format ? supabase.from('project_formats').select('script_format').eq('name', format).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!script?.content?.trim()) return null;
  const { data: reads } = await supabase.from('scenes').select('read_seconds').eq('script_id', script.id).is('removed_at', null).eq('omitted', false).order('ordinal');
  const context = await loadReadingContext(script.id);
  const parsed = parseScript(script.content, (fmt?.script_format as ScriptFormat) || 'screenplay', undefined, { context });
  const timing = timeScript(parsed.lines, (reads ?? []).map((r) => (r.read_seconds == null ? null : Number(r.read_seconds))));
  const questions = await loadQuestions().catch(() => []);
  return { pages: timing.pages, runtimeSeconds: timing.runtime, evidence: scanScript(parsed.lines, questions) };
}

export interface ProjectBrief {
  questions: BriefQuestion[];
  answers: Answers;
  context: ProjectContext;
  script: ScriptFacts | null;
  implied: Implications;
  moves: Move[];
  loading: boolean;
  error: string | null;
  answer: (question: string, value: BriefValue | null) => Promise<void>;
  reload: () => Promise<void>;
}

/**
 * A project's brief with what the suite knows about it, what it implies and
 * the moves that would push it forward. `format` and `phase` come from the
 * project's progress. Re-reads when any view changes the brief.
 */
export function useProjectBrief(projectId: string | null | undefined, format: string | null, phase: Phase | null, opts: { script?: boolean } = {}): ProjectBrief {
  const wantScript = opts.script !== false;
  const [questions, setQuestions] = useState<BriefQuestion[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [context, setContext] = useState<ProjectContext>(EMPTY_CONTEXT);
  const [script, setScript] = useState<ScriptFacts | null>(null);
  // Which load (project, format, script or not) the brief last finished; until then it's loading.
  const key = projectId ? `${projectId}|${format}|${wantScript}` : null;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = !!key && loadedKey !== key;
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (fresh = false) => {
    if (!projectId) return;
    const loadingKey = `${projectId}|${format}|${wantScript}`;
    await Promise.all([
      loadQuestions(), loadAnswers(projectId, { fresh }), loadContext(projectId, { fresh }),
      wantScript ? loadScriptFacts(projectId, format).catch(() => null) : Promise.resolve(null),
    ]).then(
      // The brief speaks the project's format: per-format overrides are
      // applied as the catalogue lands, so every view renders the wording
      // (and only the questions) that format is asked.
      ([q, a, c, s]) => { setQuestions(resolveQuestions(q, format)); setAnswers(a); setContext(c); setScript(s); setError(null); },
      (e) => setError(e instanceof Error ? e.message : 'Could not load the brief'),
    ).finally(() => setLoadedKey(loadingKey));
  }, [projectId, format, wantScript]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail?.projectId === projectId) void reload(true); };
    const focus = () => void reload(true);
    window.addEventListener(BRIEF_EVENT, on);
    window.addEventListener('focus', focus);
    return () => { window.removeEventListener(BRIEF_EVENT, on); window.removeEventListener('focus', focus); };
  }, [projectId, reload]);

  const answer = useCallback(async (question: string, value: BriefValue | null) => {
    if (!projectId) return;
    const before = answers;
    setAnswers((prev) => {
      const next = { ...prev };
      if (value == null || (Array.isArray(value) && !value.length)) delete next[question]; else next[question] = value;
      return next;
    });
    try { await saveAnswer(projectId, question, value); } catch (e) { setAnswers(before); throw e; }
  }, [projectId, answers]);

  const implied = useMemo(() => implications(questions, answers, format, script?.evidence ?? []), [questions, answers, format, script]);
  const moves = useMemo(
    () => (phase ? nextMoves({ questions, answers, format, phase, context, script }) : []),
    [questions, answers, format, phase, context, script],
  );

  return { questions, answers, context, script, implied, moves, loading, error, answer, reload };
}

/** Whether the signed-in user may shape the project, as internal.can_shape_project decides it: the owner, or a confirmed lead
 *  or contributor of a project that is not private. */
export function useCanShape(projectId: string | null | undefined, isOwner: boolean): boolean {
  // For crew: the answer, tagged with the project it's for.
  const [crew, setCrew] = useState<{ projectId: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (isOwner || !projectId) return;
    let alive = true;
    (async () => {
      const me = await awaitOSUser();
      if (!me) return;
      const [{ data }, { data: project }] = await Promise.all([
        supabase.from('project_crew').select('role, status').eq('project_id', projectId).eq('user_id', me.id).maybeSingle(),
        supabase.from('projects').select('visibility').eq('id', projectId).maybeSingle(),
      ]);
      // A project that could not be read gives no controls.
      const open = !!project && project.visibility !== 'private';
      if (alive) setCrew({ projectId, ok: open && (data?.role === 'lead' || data?.role === 'contributor') && (data.status ?? 'confirmed') === 'confirmed' });
    })();
    return () => { alive = false; };
  }, [projectId, isOwner]);
  return isOwner || (!!projectId && crew?.projectId === projectId && crew.ok);
}

/** One answer of a project's brief, kept current (e.g. the target length in the editor). */
export function useBriefAnswer(projectId: string | null | undefined, question: string): BriefValue | null {
  const key = projectId ? `${projectId}|${question}` : null;
  const [got, setGot] = useState<{ key: string; value: BriefValue | null } | null>(null);
  useEffect(() => {
    if (!projectId || !key) return;
    let alive = true;
    // The whole brief through the shared fact reads: the panels on the same page that read it ride the same request.
    const load = async (fresh = false) => {
      const answers = await readAnswers(projectId, { fresh }).catch(() => null);
      if (alive) setGot({ key, value: answers?.[question] ?? null });
    };
    void load();
    const on = (e: Event) => { if ((e as CustomEvent).detail?.projectId === projectId) void load(true); };
    const focus = () => void load(true);
    window.addEventListener(BRIEF_EVENT, on);
    window.addEventListener('focus', focus);
    return () => { alive = false; window.removeEventListener(BRIEF_EVENT, on); window.removeEventListener('focus', focus); };
  }, [projectId, question, key]);
  return key && got?.key === key ? got.value : null;
}
export * from './rollup';
