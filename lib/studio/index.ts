'use client';

// The app's Studio data layer: lib/studio/api.ts bound to the browser client,
// plus live hooks. Import from '@/lib/studio' in UI code.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { createStudioApi, type Media, type SceneMedia, type SceneRow, type CharacterMedia, type Shot, type CallSheet, type ShootDay, type CallSheetCall, type CallSheetAck, type ProjectLocation, type StoryCharacter, type SceneState, type SceneCharacter, type ReadingCorrection, type Expense, type Timesheet, type ProjectDocument, type TranscriptLine, type PostCut, type PostNote, type PostItem, type SetLogRow, type MoodBoard, type MoodBoardItem, type MoodBoardPin } from './api';
import { useLiveRows } from './live';
import type { ParsedSceneInput } from './scene-sync';
import { suitePriorsFromRows, type SuitePriors } from '@/lib/scriptos/suite-priors';

export * from './api';
export * from './media-kind';
export * from './boards';
export * from './call-sheet';
export * from './call-sheet-load';
export * from './call-sms';
export * from './locations';
export * from './money';
export * from './documents';
export * from './transcript';
export { useLiveRows } from './live';
export type { LiveRows, LiveStatus } from './live';

export const studio = createStudioApi(supabase);

// ── Media library ──────────────────────────────────────────────────────────

export function useProjectMedia(projectId: string | null) {
  return useLiveRows<Media>({
    scope: projectId,
    table: 'media',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listMedia(projectId!),
    keyOf: (m) => String(m.id),
    sort: (a, b) => b.created_at.localeCompare(a.created_at),
  });
}

export const sceneMediaKey = (l: Partial<SceneMedia>) => `${l.scene_id}:${l.media_id}`;

export function useSceneMedia(projectId: string | null) {
  return useLiveRows<SceneMedia>({
    scope: projectId,
    table: 'scene_media',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listSceneMedia(projectId!),
    keyOf: sceneMediaKey,
    sort: (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  });
}

export function useMoodBoards(projectId: string | null) {
  return useLiveRows<MoodBoard>({
    scope: projectId,
    table: 'mood_boards',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listMoodBoards(projectId!),
    keyOf: (b) => String(b.id),
    sort: (a, b) => a.created_at.localeCompare(b.created_at),
  });
}

export function useMoodBoardItems(projectId: string | null) {
  return useLiveRows<MoodBoardItem>({
    scope: projectId,
    table: 'mood_board_items',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listMoodBoardItems(projectId!),
    keyOf: (i) => String(i.id),
    sort: (a, b) => a.z - b.z || a.created_at.localeCompare(b.created_at),
  });
}

export function useMoodBoardPins(projectId: string | null) {
  return useLiveRows<MoodBoardPin>({
    scope: projectId,
    table: 'mood_board_pins',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listMoodBoardPins(projectId!),
    keyOf: (p) => String(p.id),
    sort: (a, b) => a.created_at.localeCompare(b.created_at),
  });
}

export const characterMediaKey = (l: Partial<CharacterMedia>) => `${l.character_id}:${l.media_id}`;

export function useCharacterMedia(projectId: string | null) {
  return useLiveRows<CharacterMedia>({
    scope: projectId,
    table: 'character_media',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listCharacterMedia(projectId!),
    keyOf: characterMediaKey,
    sort: (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  });
}

// ── Shot list ──────────────────────────────────────────────────────────────

export function useProjectShots(projectId: string | null) {
  return useLiveRows<Shot>({
    scope: projectId,
    table: 'shots',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listShots(projectId!),
    keyOf: (x) => String(x.id),
    sort: (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0) || String(a.created_at).localeCompare(String(b.created_at)),
  });
}

// ── Call sheets ────────────────────────────────────────────────────────────

export function useCallSheets(projectId: string | null) {
  return useLiveRows<CallSheet>({
    scope: projectId,
    table: 'call_sheets',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listCallSheets(projectId!),
    keyOf: (x) => String(x.id),
  });
}

export function useShootDays(projectId: string | null) {
  return useLiveRows<ShootDay>({
    scope: projectId, table: 'shoot_days', filter: `project_id=eq.${projectId}`,
    load: () => studio.listShootDays(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => a.day_number - b.day_number,
  });
}

export function useDocuments(projectId: string | null) {
  return useLiveRows<ProjectDocument>({
    scope: projectId, table: 'project_documents', filter: `project_id=eq.${projectId}`,
    load: () => studio.listDocuments(projectId!), keyOf: (x) => String(x.id),
  });
}

export function useExpenses(projectId: string | null) {
  return useLiveRows<Expense>({
    scope: projectId, table: 'expenses', filter: `project_id=eq.${projectId}`,
    load: () => studio.listExpenses(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at),
  });
}

export function useTimesheets(projectId: string | null) {
  return useLiveRows<Timesheet>({
    scope: projectId, table: 'timesheets', filter: `project_id=eq.${projectId}`,
    load: () => studio.listTimesheets(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => b.work_date.localeCompare(a.work_date),
  });
}

/** A scene no tool works on: cut from a locked script (omitted) or deleted from the script (removed). */
export const goneScene = (s: { omitted?: boolean | null; removed_at?: string | null }) => !!s.removed_at || !!s.omitted;

/** Every active scene of the project, across its scripts (the role tools link to these). */
export function useProjectScenes(projectId: string | null) {
  return useLiveRows<SceneRow>({
    scope: projectId, table: 'scenes', filter: `project_id=eq.${projectId}`,
    load: () => studio.listProjectScenes(projectId!), keyOf: (x) => String(x.id),
    exclude: goneScene, // not shot: the tools leave it out, on a live change too
    sort: (a, b) => a.scene_number - b.scene_number,
  });
}

export function useCharacters(projectId: string | null) {
  return useLiveRows<StoryCharacter>({
    scope: projectId, table: 'characters', filter: `project_id=eq.${projectId}`,
    load: () => studio.listCharacters(projectId!), keyOf: (x) => String(x.id),
  });
}

export function useReadingCorrections(projectId: string | null) {
  return useLiveRows<ReadingCorrection>({
    scope: projectId, table: 'reading_corrections', filter: `project_id=eq.${projectId}`,
    load: () => studio.listReadingCorrections(projectId!), keyOf: (x) => String(x.id),
  });
}

export function useSceneCharacters(projectId: string | null) {
  return useLiveRows<SceneCharacter>({
    scope: projectId, table: 'scene_characters', filter: `project_id=eq.${projectId}`,
    load: () => studio.listSceneCharacters(projectId!), keyOf: (x) => `${x.scene_id}:${x.character_id}`,
  });
}

export function useSceneStates(projectId: string | null) {
  return useLiveRows<SceneState>({
    scope: projectId, table: 'scene_states', filter: `project_id=eq.${projectId}`,
    load: () => studio.listSceneStates(projectId!), keyOf: (x) => String(x.id),
  });
}

export function useLineOverrides(scriptId: string | null) {
  return useLiveRows<{ id: string; line_index: number; forced_type: string; line_text?: string | null }>({
    scope: scriptId,
    table: 'reading_line_overrides',
    filter: `script_id=eq.${scriptId}`,
    load: () => studio.listLineOverrides(scriptId!),
    // By the primary key: a DELETE's payload carries only `id` (the table is not REPLICA IDENTITY FULL), so a key on
    // `line_index` left a removed override showing until reload (BACKLOG 3.65).
    keyOf: (x) => String(x.id),
  });
}

export function useReadingMemory(userId: string | null) {
  const [memory, setMemory] = useState<{ kind: string; name: string; metadata: Record<string, unknown>; count: number }[]>([]);
  const [loading, setLoading] = useState(false);
  // Bumped to read the memory again (a verdict taken back forgets its memory in the database).
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!userId) {
      queueMicrotask(() => setMemory([]));
      return;
    }
    queueMicrotask(() => setLoading(true));
    let cancelled = false;
    studio.getReadingMemory(userId).then((rows) => {
      if (!cancelled) {
        setMemory(rows);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) {
        setMemory([]);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [userId, nonce]);

  const writerMemory = useMemo(() => {
    if (!memory.length) return undefined;
    const confirmedNames: string[] = [];
    const rejectedNames: string[] = [];
    const titleCaseCues: string[] = [];
    const colonCues: string[] = [];
    const extensions: string[] = [];
    const transitionPatterns: string[] = [];

    for (const row of memory) {
      switch (row.kind) {
        case 'confirmed_name': confirmedNames.push(row.name); break;
        case 'rejected_name': rejectedNames.push(row.name); break;
        case 'title_case_cue': titleCaseCues.push(row.name); break;
        case 'colon_cue': colonCues.push(row.name); break;
        case 'extension': extensions.push(row.name); break;
        case 'transition_pattern': transitionPatterns.push(row.name); break;
      }
    }

    return {
      confirmedNames,
      rejectedNames,
      titleCaseCues,
      colonCues,
      extensions,
      transitionPatterns,
    };
  }, [memory]);

  return { memory, writerMemory, loading, refresh };
}

/** How long to wait before reading the suite's rows again after a part of them failed. */
export const SUITE_PRIOR_RETRY_MS: readonly number[] = [1500, 5000];
/** How long a burst of breakdown edits is allowed to settle before the suite's rows are read again. */
export const SUITE_PRIOR_LIVE_MS = 800;

/**
 * What the rest of the suite knows about a script's project, as priors for the reader (lib/scriptos/suite-priors.ts): the bible
 * entries a person wrote, the breakdown's cast and things, the roles being cast. Loaded when the script is opened and again when
 * the page comes back into view (a bible edited in another tab), whenever the project's breakdown changes (Realtime), and on `reload`. Null until loaded, and null
 * for no project: the reader then reads as it did without the suite.
 *
 * A part that failed to load is read again (SUITE_PRIOR_RETRY_MS). Until the retries run out, a partial reading replaces nothing
 * (null on a first load, so no rows are written from half a reading); after that a first load takes what there is, a complete
 * earlier reading is kept, and `failed` names the parts so the page can say so.
 */
export function useSuitePriors(projectId: string | null, scriptId: string | null) {
  const [state, setState] = useState<{ key: string; priors: SuitePriors; partial: boolean } | null>(null);
  const [failure, setFailure] = useState<{ key: string; parts: string } | null>(null);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const key = projectId && scriptId ? `${projectId}:${scriptId}` : null;
  useEffect(() => {
    if (!projectId || !scriptId || !key) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = (tries: number) => {
      studio.listSuitePriorRows(projectId, scriptId).then((rows) => {
        if (cancelled) return;
        const partial = rows.failed.length > 0;
        if (partial && tries < SUITE_PRIOR_RETRY_MS.length) { timer = setTimeout(() => attempt(tries + 1), SUITE_PRIOR_RETRY_MS[tries]); return; }
        setFailure(partial ? { key, parts: rows.failed.join(', ') } : null);
        const priors = suitePriorsFromRows(rows);
        setState((was) => {
          if (was && was.key === key) {
            if (partial && !was.partial) return was;
            // Only a change replaces the priors: an identical reload must not re-read the script.
            if (JSON.stringify(was.priors) === JSON.stringify(priors)) return was.partial === partial ? was : { key, priors: was.priors, partial };
          }
          return { key, priors, partial };
        });
      }).catch(() => { /* listSuitePriorRows never rejects; a part that failed is named in its `failed` */ });
    };
    attempt(0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [projectId, scriptId, key, nonce]);
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);
  // A breakdown edited in another tab or by a crew mate reaches the reader at once, not on the next focus (topic `project:<id>:…`
  // is covered by the realtime rule for project people). A burst of edits is read once.
  useEffect(() => {
    if (!projectId || !scriptId || typeof supabase.channel !== 'function') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(timer); timer = setTimeout(reload, SUITE_PRIOR_LIVE_MS); };
    const channel = supabase.channel(`project:${projectId}:suite-priors`, { config: { private: true } });
    for (const table of ['breakdown_elements', 'breakdown_categories', 'casting_candidates', 'character_media']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `project_id=eq.${projectId}` }, soon);
    }
    // The character bible has no project column: it belongs to the script.
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'script_characters', filter: `script_id=eq.${scriptId}` }, soon);
    channel.subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [projectId, scriptId, reload]);
  return { priors: state && state.key === key ? state.priors : null, failed: failure && failure.key === key ? failure.parts : '', reload };
}

export function useProjectLocations(projectId: string | null) {
  return useLiveRows<ProjectLocation>({
    scope: projectId,
    table: 'project_locations',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listLocations(projectId!),
    keyOf: (x) => String(x.id),
  });
}

export function useCallSheetAcks(projectId: string | null) {
  return useLiveRows<CallSheetAck>({
    scope: projectId,
    table: 'call_sheet_acks',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listCallSheetAcks(projectId!),
    keyOf: (x) => `${x.call_sheet_id}:${x.user_id}`,
  });
}

export function useCallSheetCalls(projectId: string | null) {
  return useLiveRows<CallSheetCall>({
    scope: projectId,
    table: 'call_sheet_calls',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listCalls(projectId!),
    keyOf: (x) => String(x.id),
  });
}

// ── On set ─────────────────────────────────────────────────────────────────

/** The project's set log (clock stamps, day notes, continuity), live, oldest first. */
export function useSetLog(projectId: string | null) {
  return useLiveRows<SetLogRow>({
    scope: projectId,
    table: 'set_log',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listSetLog(projectId!),
    keyOf: (x) => String(x.id),
    sort: (a, b) => a.at.localeCompare(b.at),
  });
}

// ── Post-production ────────────────────────────────────────────────────────

/** Who plays whom (character_castings), live. Character names are stored upper case. */
export type CastingRow = { id: string; project_id: string; character_id: string | null; character_name: string; crew_user_id: string; created_at: string | null };

export function useCastings(projectId: string | null) {
  return useLiveRows<CastingRow>({
    scope: projectId,
    table: 'character_castings',
    filter: `project_id=eq.${projectId}`,
    load: async () => {
      const { data, error } = await supabase
        .from('character_castings')
        .select('id, project_id, character_id, character_name, crew_user_id, created_at')
        .eq('project_id', projectId!);
      if (error) throw new Error(error.message || 'Could not load castings');
      return data;
    },
    keyOf: (x) => String(x.id),
  });
}

export function usePostCuts(projectId: string | null) {
  return useLiveRows<PostCut>({
    scope: projectId, table: 'post_cuts', filter: `project_id=eq.${projectId}`,
    load: () => studio.listCuts(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => b.created_at.localeCompare(a.created_at),
  });
}

export function usePostNotes(projectId: string | null) {
  return useLiveRows<PostNote>({
    scope: projectId, table: 'post_notes', filter: `project_id=eq.${projectId}`,
    load: () => studio.listPostNotes(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => Number(a.at_seconds) - Number(b.at_seconds) || a.created_at.localeCompare(b.created_at),
  });
}

export function usePostItems(projectId: string | null) {
  return useLiveRows<PostItem>({
    scope: projectId, table: 'post_items', filter: `project_id=eq.${projectId}`,
    load: () => studio.listPostItems(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  });
}

// ── Scene index ────────────────────────────────────────────────────────────

/** Active scenes of one script, live. */
export function useScriptScenes(scriptId: string | null) {
  return useLiveRows<SceneRow>({
    scope: scriptId,
    table: 'scenes',
    filter: `script_id=eq.${scriptId}`,
    load: () => studio.listScenes(scriptId!),
    keyOf: (s) => String(s.id),
    exclude: goneScene,
    sort: (a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0),
  });
}

/** The scenes cut from one script's locked numbers (OMITTED), live: they keep their number and leave the tools. */
export function useOmittedScenes(scriptId: string | null) {
  return useLiveRows<SceneRow>({
    scope: scriptId,
    table: 'scenes',
    copy: 'scenes-omitted',
    filter: `script_id=eq.${scriptId}`,
    load: async () => (await studio.listScenes(scriptId!, { includeOmitted: true })).filter((s) => s.omitted),
    keyOf: (s) => String(s.id),
    exclude: (s) => !!s.removed_at || !s.omitted,
    sort: (a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0),
  });
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'error';

/**
 * Keeps a script's scene index in step with `scenes` (parsed from its text),
 * debounced. Returns the sync state so the UI can say what's happening.
 */
export function useSceneIndexSync(scriptId: string | null, scenes: ParsedSceneInput[] | null, delayMs = 1500) {
  const [state, setState] = useState<SyncState>('idle');
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);
  const signature = useMemo(() => (scenes ? JSON.stringify(scenes.map((s) => [s.heading, s.location, s.timeOfDay, s.characters, s.eighths])) : null), [scenes]);
  const latest = useRef(scenes);
  useLayoutEffect(() => { latest.current = scenes; });

  const syncNow = useCallback(async () => {
    if (!scriptId || !latest.current) return;
    const mine = ++run.current;
    setState('syncing');
    try {
      await studio.syncScriptScenes(scriptId, latest.current);
      if (mine === run.current) { setState('synced'); setError(null); }
    } catch (e) {
      if (mine === run.current) { setState('error'); setError(e instanceof Error ? e.message : 'Could not sync scenes'); }
    }
  }, [scriptId]);

  useEffect(() => {
    if (!scriptId || signature === null) return;
    const t = setTimeout(() => { void syncNow(); }, delayMs);
    return () => clearTimeout(t);
  }, [scriptId, signature, delayMs, syncNow]);

  return { state, error, syncNow };
}

// ── Private files ──────────────────────────────────────────────────────────

const URL_TTL_SECONDS = 3600;
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const urlCache = new Map<string, { url: string; expires: number }>();
const inflight = new Map<string, Promise<void>>();

async function ensureSigned(paths: string[]) {
  const now = Date.now();
  const need = paths.filter((p) => {
    const hit = urlCache.get(p);
    return (!hit || hit.expires - now < REFRESH_MARGIN_MS) && !inflight.has(p);
  });
  if (need.length) {
    const job = studio.signedUrls(need, URL_TTL_SECONDS).then((urls) => {
      const expires = Date.now() + URL_TTL_SECONDS * 1000;
      for (const [p, url] of Object.entries(urls)) urlCache.set(p, { url, expires });
    }).finally(() => need.forEach((p) => inflight.delete(p)));
    need.forEach((p) => inflight.set(p, job));
  }
  await Promise.all(paths.map((p) => inflight.get(p)).filter(Boolean));
}

/**
 * Signed URLs for private files, cached and renewed before they expire.
 * Returns a map of storage path → URL (missing until loaded).
 */
export function useSignedUrls(paths: Array<string | null | undefined>): Record<string, string> {
  const key = useMemo(() => Array.from(new Set(paths.filter(Boolean) as string[])).sort().join('\n'), [paths]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const list = key ? key.split('\n') : [];
    let cancelled = false;
    const refresh = () => {
      ensureSigned(list)
        .then(() => {
          if (cancelled) return;
          const out: Record<string, string> = {};
          for (const p of list) { const hit = urlCache.get(p); if (hit) out[p] = hit.url; }
          setUrls(out);
        })
        .catch(() => { /* thumbnails fall back to their placeholder */ });
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MARGIN_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [key]);

  return urls;
}

/** The URL to display a media item at: signed for files, the link otherwise. */
export function mediaSrc(m: Pick<Media, 'storage_path' | 'external_url'>, signed: Record<string, string>): string | null {
  if (m.storage_path) return signed[m.storage_path] ?? null;
  return m.external_url;
}

// ── Scripts in a project ───────────────────────────────────────────────────
// Not a Realtime table on purpose (a script row carries the whole screenplay);
// reloaded on focus instead.

export interface ProjectScript { id: string; title: string; updated_at: string | null; format: string | null; /** The script this one was branched from (4.12), when it is a branch. */ branch_of?: string | null }
const NO_SCRIPTS: ProjectScript[] = [];

export function useProjectScripts(projectId: string | null) {
  // The list, tagged with its project; a project without one yet is loading.
  const [got, setGot] = useState<{ projectId: string; scripts: ProjectScript[]; ok: boolean } | null>(null);
  const mine = projectId && got?.projectId === projectId ? got : null;
  const scripts = mine?.scripts ?? NO_SCRIPTS;
  const status: 'loading' | 'ready' | 'error' = !projectId ? 'ready' : !mine ? 'loading' : mine.ok ? 'ready' : 'error';

  const reload = useCallback(async () => {
    if (!projectId) return;
    await supabase
      .from('scripts')
      .select('id, title, updated_at, format, branch_of')
      .eq('project_id', projectId)
      .order('updated_at', { ascending: false })
      .then(({ data, error }) => setGot((g) => (error
        ? { projectId, scripts: g?.projectId === projectId ? g.scripts : [], ok: false }
        : { projectId, scripts: data, ok: true })));
  }, [projectId]);

  useEffect(() => {
    void reload();
    const onVisible = () => { if (document.visibilityState === 'visible') void reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  return { scripts, status, reload };
}

/** A script's current text from the server, for syncing its scene index outside the editor. */
export async function fetchScriptContent(scriptId: string): Promise<string> {
  const { data, error } = await supabase.from('scripts').select('content').eq('id', scriptId).single();
  if (error) throw new Error(error.message);
  return data.content ?? '';
}

/** A script's text and its format, for reading it outside the editor (a performer's sides on the call page). */
export async function fetchScriptForReading(scriptId: string): Promise<{ content: string; format: string | null }> {
  const { data, error } = await supabase.from('scripts').select('content, format').eq('id', scriptId).single();
  if (error) throw new Error(error.message);
  return { content: data.content ?? '', format: data.format ?? null };
}

// ── Transcripts ────────────────────────────────────────────────────────────

export function useTranscriptLines(projectId: string | null) {
  return useLiveRows<TranscriptLine>({
    scope: projectId,
    table: 'transcript_lines',
    filter: `project_id=eq.${projectId}`,
    load: () => studio.listTranscriptLines(projectId!),
    keyOf: (l) => String(l.id),
    sort: (a, b) => (a.media_id === b.media_id ? a.position - b.position : a.media_id.localeCompare(b.media_id)),
  });
}
