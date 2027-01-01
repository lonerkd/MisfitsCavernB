import { supabase } from './client';
import type { Json } from './database.types';
import { loadFormats, findFormat } from '@/lib/formats/formats';
import { composeRules, toPacks } from '@/lib/os/packs';
import { PHASE_STATUS, type FormatStage, type Phase } from '@/lib/os/phases';
import { tallyItems, toSignals, type ItemTally, type ProjectSignals } from '@/lib/os/progress';
import type { ProjectSettings } from '@/lib/types/settings';
import { NO_PROJECT_PATH, toProjectPath, withProjectPath, type ProjectPath } from '@/lib/os/project-path';
import { NO_STAGE_OVERRIDES, toStageOverrides, withStageOverrides, type StageOverrides } from '@/lib/os/stages';
import { listRecords } from './productionRecords';
import { guideDayFacts, type GuideAck, type GuideSheet } from '@/lib/guides/shoot-day-facts';
import { todayLocal } from '@/lib/studio/day-path';
import { dealList, dealWatch, deliverySummary } from '@/lib/projects/deals';
import { festivalDeadline } from '@/lib/projects/festival-deadline';
import { PROGRESS_EVENT, readPathRules, readState, sharedFactRead, type ReadOptions } from '@/lib/os/facts';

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
    const [state, own] = await Promise.all([readState(projectId, opts), readOwnPath(projectId, opts)]);
    // The development counts come in the state read; the seven separate reads are for a server whose answer has none yet.
    const development = state ? developmentFrom(state.development) ?? await readDevelopmentFacts(projectId) : null;
    const signals = state ? toSignals(state.signals) : null;
    if (!signals || !state) return signals;
    // The format's rules, with its companion packs alongside, then the project's own stages (skipped or renamed phases) over both.
    const items = state.graph?.items ?? 0;
    const [shaped, item_tally] = await Promise.all([withOwnPath(signals, own), items > 0 ? readItemTally(projectId) : Promise.resolve({})]);
    return { ...shaped, items, item_tally, ...own.work, ...own.selling, ...(development as DevelopmentFacts), answers: state.answers };
  }, !!opts.fresh);
}

type OwnPath = { stages: StageOverrides; path: ProjectPath; packs: string[] };

function toOwnPath(settings: unknown): OwnPath {
  const s = settings as { stages?: unknown; packs?: unknown; path?: unknown } | null;
  return { stages: toStageOverrides(s?.stages), path: toProjectPath(s?.path), packs: toPacks(s?.packs) };
}

/** The signals as this project shapes its path: its companion formats, its format's added stages, then its own stages and switches. */
async function withOwnPath(signals: ProjectSignals, own: OwnPath): Promise<ProjectSignals> {
  const [companions, stages] = await Promise.all([companionRules(own.packs, signals.project_type), formatStagesOf(signals.project_type)]);
  const rules = composeRules(signals.format, companions);
  // The stages a format adds come from the formats list, as the approval gates do: project_progress() does not carry them.
  const withStages = rules && stages.length ? { ...rules, stages } : rules;
  return { ...signals, packs: toPacks(own.packs, signals.project_type), skip_needs: own.path.skip_needs, format: withProjectPath(withStageOverrides(withStages, own.stages), own.path) };
}

/**
 * The project's own items counted by kind and Status, for the packs' milestones ("every track mastered"). Read only when the
 * project has items; a read that fails counts as none, so a milestone stays open rather than ticking on a guess.
 */
async function readItemTally(projectId: string): Promise<ItemTally> {
  const { data, error } = await supabase.from('project_items').select('kind, fields').eq('project_id', projectId).limit(2000);
  return error || !data ? {} : tallyItems(data);
}

/** The stages a format adds inside its phases; none when it has none or the list cannot be read. */
async function formatStagesOf(name: string | null): Promise<FormatStage[]> {
  if (!name) return [];
  try { return findFormat(await loadFormats(), name)?.rules.stages ?? []; } catch { return []; }
}

/** The rules of the companion formats a project carries; one that cannot be read or no longer exists is left out. */
async function companionRules(packs: string[], main: string | null | undefined) {
  if (!packs.length) return [];
  try {
    const formats = await loadFormats();
    return toPacks(packs, main).map((n) => findFormat(formats, n)?.rules).filter((r): r is NonNullable<typeof r> => !!r);
  } catch { return []; }
}

/** The project's own say over its path (`settings.stages` and `settings.packs`); with none, or when it cannot be read, the format's path stands. */
type SellingFacts = Pick<ProjectSignals, 'deals_signed' | 'deals_open' | 'festivals_planned' | 'festivals_accepted' | 'selling_deadline'>;
const NO_SELLING: SellingFacts = { deals_signed: 0, deals_open: 0, festivals_planned: 0, festivals_accepted: 0, selling_deadline: null };

/** Selling, counted only (Run D D5): signed/open distribution deals and festival states, with the nearest dated deadline in words. */
function sellingFacts(settings: unknown, festivalSubmissions: unknown): SellingFacts {
  const deals = dealList(settings as ProjectSettings | null, 'distribution');
  const festivals = (Array.isArray(festivalSubmissions) ? festivalSubmissions : [])
    .filter((f): f is { status: string; deadline?: string; name?: string } => !!f && typeof f === 'object');
  const watches = [
    ...deals.map((d) => dealWatch('distribution', d)?.text),
    ...deals.map((d) => deliverySummary(d.deliveries)?.text),
    ...festivals.map((f) => festivalDeadline(f as never)?.text),
  ].filter((x): x is string => !!x);
  return {
    deals_signed: deals.filter((d) => d.status === 'signed').length,
    deals_open: deals.filter((d) => d.status === 'pitched' || d.status === 'offer').length,
    festivals_planned: festivals.filter((f) => f.status === 'planned').length,
    festivals_accepted: festivals.filter((f) => f.status === 'accepted').length,
    selling_deadline: watches[0] ?? null,
  };
}

function readOwnPath(projectId: string, opts: ReadOptions): Promise<{ stages: StageOverrides; path: ProjectPath; packs: string[]; work: WorkFacts; selling: SellingFacts }> {
  return sharedFactRead(`${projectId}|stages`, async () => {
    const [{ data, error }, work] = await Promise.all([supabase.from('projects').select('settings, festival_submissions').eq('id', projectId).maybeSingle(), readWorkFacts(projectId)]);
    if (error) return { stages: NO_STAGE_OVERRIDES, path: NO_PROJECT_PATH, packs: [], work, selling: NO_SELLING };
    return { ...toOwnPath(data?.settings), work, selling: sellingFacts(data?.settings, data?.festival_submissions) };
  }, !!opts.fresh);
}

type DevelopmentFacts = Pick<ProjectSignals, 'boards' | 'world_entries' | 'pitch_boards' | 'job_posts_open' | 'casting_candidates' | 'campaigns_live' | 'campaigns_dated'>;

/**
 * Pitch boards made from this project. A pitch board is a portfolio row with
 * pages (`portfolio_blocks`, seeded with a cover when the board starts); a
 * plain portfolio entry or credit linked back to the project has none, and
 * must not earn the pitch rung (Dec 12: one portfolio entry faked both).
 * Any read that fails counts as nothing.
 */
async function readPitchBoards(projectId: string): Promise<number> {
  const { data: rows, error } = await supabase.from('portfolio_projects').select('id').eq('source_project_id', projectId);
  if (error || !rows?.length) return 0;
  const { data: blocks, error: blocksError } = await supabase.from('portfolio_blocks')
    .select('portfolio_project_id').in('portfolio_project_id', rows.map((r) => r.id));
  if (blocksError || !blocks) return 0;
  return new Set(blocks.map((b) => b.portfolio_project_id)).size;
}

/**
 * The fleshing-out the progress count cannot see (Run D D2): mood boards, the
 * world's entries and pitch boards. Each read that fails counts as nothing, so
 * the lifecycle never claims material it could not read.
 */
/** The counts from the state read, or null when the server's answer carries none. */
function developmentFrom(d: Record<string, number> | null | undefined): DevelopmentFacts | null {
  if (!d || typeof d !== 'object') return null;
  const n = (k: string) => (typeof d[k] === 'number' ? d[k] : 0);
  return { boards: n('boards'), world_entries: n('world_entries'), pitch_boards: n('pitch_boards'), job_posts_open: n('job_posts_open'), casting_candidates: n('casting_candidates'), campaigns_live: n('campaigns_live'), campaigns_dated: n('campaigns_dated') };
}

async function readDevelopmentFacts(projectId: string): Promise<DevelopmentFacts> {
  const [boards, world, pitch, posts, candidates, campaigns] = await Promise.all([
    supabase.from('mood_boards').select('id', { count: 'exact', head: true }).eq('project_id', projectId),
    supabase.from('worlds').select('locations, lore, rules, timeline').eq('project_id', projectId).maybeSingle(),
    readPitchBoards(projectId),
    supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('status', 'open'),
    supabase.from('casting_candidates').select('id', { count: 'exact', head: true }).eq('project_id', projectId),
    supabase.from('campaigns').select('status, start_date').eq('project_id', projectId),
  ]);
  const rows = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  return {
    boards: boards.error ? 0 : boards.count ?? 0,
    world_entries: world.error || !world.data ? 0
      : rows(world.data.locations) + rows(world.data.lore) + rows(world.data.rules) + rows(world.data.timeline),
    pitch_boards: pitch,
    job_posts_open: posts.error ? 0 : posts.count ?? 0,
    casting_candidates: candidates.error ? 0 : candidates.count ?? 0,
    campaigns_live: campaigns.error ? 0 : (campaigns.data ?? []).filter((c) => c.status === 'live').length,
    campaigns_dated: campaigns.error ? 0 : (campaigns.data ?? []).filter((c) => c.start_date).length,
  };
}

type WorkFacts = Pick<ProjectSignals, 'offloads' | 'offloads_pending' | 'my_sheets_seen' | 'my_hours'>;

/**
 * What the shoot-day steps of the Guide read, for the day that matters now (`lib/guides/shoot-day-facts.ts`): the card offloads
 * dated the last day shot, whether the signed-in person acknowledged the sheet of their next day, and their hours on the last
 * day shot. Each read that fails (offline, refused) counts as nothing, so the step stays open rather than ticking on a guess.
 */
async function readWorkFacts(projectId: string): Promise<WorkFacts> {
  const uid = await Promise.resolve(supabase.auth?.getUser?.()).then((r) => r?.data?.user?.id).catch(() => undefined);
  const none = { data: [], error: null };
  const [rec, days, sheets, acks, hours] = await Promise.all([
    listRecords(projectId, 'mediaOffloads').catch(() => []),
    supabase.from('shoot_days').select('shoot_date').eq('project_id', projectId),
    supabase.from('call_sheets').select('id, shoot_date, version').eq('project_id', projectId).gt('version', 0),
    uid ? supabase.from('call_sheet_acks').select('call_sheet_id, version').eq('project_id', projectId).eq('user_id', uid) : Promise.resolve(none),
    uid ? supabase.from('timesheets').select('work_date').eq('project_id', projectId).eq('user_id', uid) : Promise.resolve(none),
  ]);
  return guideDayFacts({
    today: todayLocal(),
    dayDates: days.error ? [] : ((days.data ?? []) as Array<{ shoot_date: string | null }>).map((d) => d.shoot_date),
    sheets: sheets.error ? [] : (sheets.data ?? []) as GuideSheet[],
    acks: acks.error ? [] : (acks.data ?? []) as GuideAck[],
    hours: hours.error ? [] : (hours.data ?? []) as Array<{ work_date: string | null }>,
    offloads: rec as Array<Record<string, unknown>>,
  });
}

/** `projects_progress` reads at most this many ids per call. */
const BATCH = 200;

/** Signals for many projects; ones the caller can't see are absent. Asked in batches (RLS applies to each call), so no card past 200 loses its bar. */
export async function fetchProjectsSignals(projectIds: string[]): Promise<Record<string, ProjectSignals>> {
  const ids = [...new Set(projectIds)];
  if (!ids.length) return {};
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += BATCH) batches.push(ids.slice(i, i + BATCH));
  const [answers, settings] = await Promise.all([
    Promise.all(batches.map(async (p_projects) => {
      const { data, error } = await supabase.rpc('projects_progress', { p_projects });
      if (error) throw new Error(error.message || 'Could not load project progress');
      return data;
    })),
    readOwnPaths(batches),
    readPathRules(),
  ]);
  const out: Record<string, ProjectSignals> = {};
  for (const data of answers) {
    for (const [id, raw] of Object.entries((data && typeof data === 'object' ? data : {}) as Record<string, unknown>)) {
      const s = toSignals(raw);
      if (s) out[id] = s;
    }
  }
  await Promise.all(Object.entries(out).map(async ([id, s]) => { out[id] = await withOwnPath(s, settings.get(id) ?? toOwnPath(null)); }));
  return out;
}

/** Each listed project's own path settings; a batch that cannot be read leaves the format's path standing, as for one project. */
async function readOwnPaths(batches: string[][]): Promise<Map<string, OwnPath>> {
  const out = new Map<string, OwnPath>();
  await Promise.all(batches.map(async (ids) => {
    const { data, error } = await supabase.from('projects').select('id, settings').in('id', ids);
    if (!error) for (const row of data ?? []) out.set(row.id, toOwnPath(row.settings));
  }));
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

/** The project's settings as they are now: what an Undo reads before writing one key back. */
export async function readProjectSettings(projectId: string): Promise<ProjectSettings> {
  const { data, error } = await supabase.from('projects').select('settings').eq('id', projectId).single();
  if (error) throw new Error(error.message || 'Could not read the project settings');
  return (data.settings ?? {}) as unknown as ProjectSettings;
}

/** Puts a file back on a finishing step, only while the step has none: null when it has another one now, or is gone. */
export async function putStepFileBack(itemId: string, file: { asset_url: string | null; asset_media_id: string | null }) {
  const { data, error } = await supabase.from('post_items').update(file).eq('id', itemId).is('asset_url', null).is('asset_media_id', null).select('*').maybeSingle();
  if (error) throw new Error(error.message || 'Could not put the file back');
  return data;
}

/**
 * Owner only (RLS): merges `patch` into the project's settings. Made offline it waits on the device and is sent
 * later (`QUEUEABLE_RPCS`), and then answers `{}`: callers must not read the answer.
 */
export async function patchProjectSettings(projectId: string, patch: Partial<ProjectSettings>): Promise<ProjectSettings> {
  const { data, error } = await supabase.rpc('patch_project_settings', {
    p_project_id: projectId,
    p_patch: patch as unknown as Json,
  });
  if (error) throw new Error(error.message || 'Could not save project settings');
  announceProgressChange(projectId);
  return (data as unknown as ProjectSettings) ?? {};
}

export type MealPlanResult<T> = { status: 'saved' | 'unchanged' | 'conflict'; plan: T | null };

/** Sets (or with `plan` null removes) one shoot day's meals, only if the day still holds `was` (BACKLOG 3.64). */
export async function setMealPlan<T extends object>(projectId: string, day: string, plan: T | null, was: T | null): Promise<MealPlanResult<T>> {
  const { data, error } = await supabase.rpc('set_meal_plan', {
    p_project_id: projectId,
    p_day: day,
    p_plan: plan as unknown as Json,
    p_was: was as unknown as Json,
  });
  if (error) throw new Error(error.message || 'Could not save that meal plan');
  const result = data as unknown as MealPlanResult<T>;
  if (result.status === 'saved') announceProgressChange(projectId);
  return result;
}

/** Owner only (RLS): open every tool now, or go back to phase by phase. */
export async function setUnlockAllTools(projectId: string, unlockAll: boolean): Promise<void> {
  await patchProjectSettings(projectId, { unlockAllTools: unlockAll });
}

/** Owner only (RLS): guidance off on this project, for everyone, or back on (WF-1). */
export async function setProjectGuidanceOff(projectId: string, off: boolean): Promise<void> {
  await patchProjectSettings(projectId, { guidanceOff: off });
}
