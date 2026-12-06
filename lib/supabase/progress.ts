import { supabase } from './client';
import type { Json } from './database.types';
import { PHASE_STATUS, type Phase } from '@/lib/os/phases';
import { toSignals, type ProjectSignals } from '@/lib/os/progress';
import type { ProjectSettings } from '@/lib/types/settings';
import { NO_STAGE_OVERRIDES, toStageOverrides, withStageOverrides, type StageOverrides } from '@/lib/os/stages';
import { PROGRESS_EVENT, readState, sharedFactRead, type ReadOptions } from '@/lib/os/facts';

/** Fired after anything that changes a project's progress, so every panel re-reads it (defined with the shared fact reads). */
export { PROGRESS_EVENT };

export function announceProgressChange(projectId: string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: { projectId } }));
}

/** Null when the caller can't see the project. */
export async function fetchProjectSignals(projectId: string): Promise<ProjectSignals | null> {
  const { data, error } = await supabase.rpc('project_progress', { p_project: projectId });
  if (error) throw new Error(error.message || 'Could not load project progress');
  return toSignals(data);
}

/** The signals through the one state read (lib/os/facts): one request per project at a time, briefly reused, shared with the Brief and the brain. */
export function readSignals(projectId: string, opts: ReadOptions = {}): Promise<ProjectSignals | null> {
  return sharedFactRead(`${projectId}|signals`, async () => {
    const [state, stages] = await Promise.all([readState(projectId, opts), readStages(projectId, opts)]);
    const signals = state ? toSignals(state.signals) : null;
    // The project's own stages (skipped or renamed phases) lie over its format's.
    return signals && state ? { ...signals, answers: state.answers, format: withStageOverrides(signals.format, stages) } : signals;
  }, !!opts.fresh);
}

/** The project's own say over its stages (`settings.stages`); with none, or when it cannot be read, the format's stages stand. */
function readStages(projectId: string, opts: ReadOptions): Promise<StageOverrides> {
  return sharedFactRead(`${projectId}|stages`, async () => {
    const { data, error } = await supabase.from('projects').select('settings').eq('id', projectId).maybeSingle();
    if (error) return NO_STAGE_OVERRIDES;
    return toStageOverrides((data?.settings as { stages?: unknown } | null)?.stages);
  }, !!opts.fresh);
}

/** `projects_progress` reads at most this many ids per call. */
const BATCH = 200;

/** Signals for many projects; ones the caller can't see are absent. Asked in batches (RLS applies to each call), so no card past 200 loses its bar. */
export async function fetchProjectsSignals(projectIds: string[]): Promise<Record<string, ProjectSignals>> {
  const ids = [...new Set(projectIds)];
  if (!ids.length) return {};
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += BATCH) batches.push(ids.slice(i, i + BATCH));
  const answers = await Promise.all(batches.map(async (p_projects) => {
    const { data, error } = await supabase.rpc('projects_progress', { p_projects });
    if (error) throw new Error(error.message || 'Could not load project progress');
    return data;
  }));
  const out: Record<string, ProjectSignals> = {};
  for (const data of answers) {
    for (const [id, raw] of Object.entries((data && typeof data === 'object' ? data : {}) as Record<string, unknown>)) {
      const s = toSignals(raw);
      if (s) out[id] = s;
    }
  }
  return out;
}

/** Owner only (RLS): shelve the project, or bring it back. */
export async function setProjectArchived(projectId: string, archived: boolean): Promise<void> {
  const { data, error } = await supabase.from('projects')
    .update({ archived_at: archived ? new Date().toISOString() : null }).eq('id', projectId).select('id');
  if (error) throw new Error(error.message || 'Could not archive the project');
  if (!data?.length) throw new Error('Only the project owner can archive it');
  announceProgressChange(projectId);
}

/** Owner only (RLS): moves the project to a phase. */
export async function setProjectPhase(projectId: string, phase: Phase): Promise<void> {
  const { data, error } = await supabase.from('projects').update({ status: PHASE_STATUS[phase] }).eq('id', projectId).select('id');
  if (error) throw new Error(error.message || 'Could not change the phase');
  if (!data?.length) throw new Error('Only the project owner can change its phase');
  announceProgressChange(projectId);
}

/**
 * Owner only: pass a phase gate — carry the listed library items forward or
 * archive them, and move the project to `phase`, in one step (the
 * advance_phase function). Returns how many were archived and carried.
 */
export async function advancePhase(projectId: string, phase: Phase, choice: { default: 'carry' | 'archive'; exceptions: string[] }): Promise<{ archived: number; carried: number }> {
  const { data, error } = await supabase.rpc('advance_phase', { p_project: projectId, p_to: PHASE_STATUS[phase], p_default: choice.default, p_exceptions: choice.exceptions });
  if (error) throw new Error(error.message || 'Could not pass the gate');
  announceProgressChange(projectId);
  const out = (data ?? {}) as { archived?: number; carried?: number };
  return { archived: out.archived ?? 0, carried: out.carried ?? 0 };
}

/** Every library item still working, all of them (the read is paged past the 1,000-row cap), for the gate. */
export async function listWorkingMedia(projectId: string): Promise<Array<{ id: string; title: string; kind: string; shared: boolean; lifecycle: string }>> {
  const out: Array<{ id: string; title: string; kind: string; shared: boolean; lifecycle: string }> = [];
  const PAGE = 1000;
  let after: string | null = null;
  // Keyset pages (id > last id): each page costs the same however far in, unlike OFFSET.
  for (;;) {
    let q = supabase.from('media').select('id, title, kind, shared, lifecycle').eq('project_id', projectId).eq('lifecycle', 'working').order('id').limit(PAGE);
    if (after) q = q.gt('id', after);
    const { data, error } = await q;
    if (error) throw new Error(error.message || 'Could not read the library');
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
    after = data[data.length - 1].id;
  }
  return out;
}

/** Owner only (RLS): the project's format (public.project_formats). */
export async function setProjectFormat(projectId: string, format: string): Promise<void> {
  const { data, error } = await supabase.from('projects').update({ project_type: format }).eq('id', projectId).select('id');
  if (error) throw new Error(error.message || 'Could not change the format');
  if (!data?.length) throw new Error('Only the project owner can change its format');
  announceProgressChange(projectId);
}

/** Owner only (RLS). */
export async function setProjectLogline(projectId: string, logline: string): Promise<void> {
  const { data, error } = await supabase.from('projects').update({ description: logline.trim() }).eq('id', projectId).select('id');
  if (error) throw new Error(error.message || 'Could not save the logline');
  if (!data?.length) throw new Error('Only the project owner can change the logline');
  announceProgressChange(projectId);
}

/** An https image link, 500 characters at most, no spaces: what `projects_logo_url_https` accepts. */
export function isLogoUrl(v: string): boolean {
  return v.length <= 500 && /^https:\/\/\S+$/.test(v);
}

/** Owner only (RLS): the logo the print kit shows on every printed document. An empty link clears it. */
export async function setProjectLogo(projectId: string, logoUrl: string): Promise<string | null> {
  const next = logoUrl.trim();
  if (next && !isLogoUrl(next)) throw new Error('The logo must be an https link to an image.');
  const { data, error } = await supabase.from('projects').update({ logo_url: next || null }).eq('id', projectId).select('logo_url');
  if (error) throw new Error(error.message || 'Could not save the logo');
  if (!data?.length) throw new Error('Only the project owner can change the logo');
  announceProgressChange(projectId);
  return data[0].logo_url;
}

/** Owner only (RLS): merges `patch` into the project's settings. */
export async function patchProjectSettings(projectId: string, patch: Partial<ProjectSettings>): Promise<ProjectSettings> {
  const { data, error } = await supabase.rpc('patch_project_settings', {
    p_project_id: projectId,
    p_patch: patch as unknown as Json,
  });
  if (error) throw new Error(error.message || 'Could not save project settings');
  announceProgressChange(projectId);
  return (data as unknown as ProjectSettings) ?? {};
}

/** Owner only (RLS): open every tool now, or go back to phase by phase. */
export async function setUnlockAllTools(projectId: string, unlockAll: boolean): Promise<void> {
  await patchProjectSettings(projectId, { unlockAllTools: unlockAll });
}

/** Owner only (RLS): guidance off on this project, for everyone, or back on (WF-1). */
export async function setProjectGuidanceOff(projectId: string, off: boolean): Promise<void> {
  await patchProjectSettings(projectId, { guidanceOff: off });
}
