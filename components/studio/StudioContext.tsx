'use client';

// One provider for the Studio page: the active project's library, scene index
// and links, loaded once and kept live, shared by every tab. Replaces the old
// 90-field untyped context.

import { sweepHeldFiles } from '@/lib/os/undo-rows';
import { useToast } from '@/components/ui/Toast';
import { setUndoContext } from '@/lib/os/undo';
import { useViewAs, effectiveOwner } from '@/lib/os/viewAs';
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { studioScriptPrefKey, type Project } from '@/lib/os';
import { isEcho, postToSplit, useSplitMessages, type SceneAttention } from '@/lib/split/pane';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { parseScript } from '@/lib/scriptos/parser';
import type { ParsedSceneInput } from '@/lib/studio/scene-sync';
import { canPlanSections, planSections } from '@/lib/scriptos/plan-sections';
import { numbersLocked, sceneNumbers } from '@/lib/scriptos/scene-numbers';
import { contextFromProject } from '@/lib/scriptos/context';
import { withSuitePriors } from '@/lib/scriptos/suite-priors';
import { withPreviousDraft } from '@/lib/scriptos/reading-context';
import { fetchLatestRevisionSnapshot } from '@/lib/studio/reading-context';
import { castByScene, castIdsByScene, castIdsOfScene, castOfScene } from '@/lib/film/cast';
import { listRecordLinks, type RecordLinkRow } from '@/lib/supabase/productionRecords';
import { recordsByScene, type KindCount } from '@/lib/studio/record-links';
import { useLocationSearch } from '@/lib/hooks/useSearchParam';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { EntityCardHost } from '@/components/film/EntityCard';
import { announceProgressChange } from '@/lib/supabase/progress';
import type { ProductionView, StudioTab } from '@/lib/os/progress';
import { useDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import {
  fetchScriptContent,
  studio,
  useCastings,
  useCharacters,
  useSceneCharacters,
  useReadingCorrections,
  useProjectLocations,
  useLineOverrides,
  useSuitePriors,
  useProjectMedia,
  useProjectScripts,
  useProjectShots,
  usePostCuts,
  usePostNotes,
  useSceneMedia,
  useLiveRows,
  useScriptScenes,
  useOmittedScenes,
  type LiveRows,
  type Media,
  type ProjectScript,
  type SceneMedia,
  type SceneRow,
  type Shot,
  type PostCut,
  type PostNote,
  type SyncState,
} from '@/lib/studio';

export interface StudioData {
  project: Project;
  userId: string;
  isOwner: boolean;
  media: LiveRows<Media>;
  links: LiveRows<SceneMedia>;
  shots: LiveRows<Shot>;
  cuts: LiveRows<PostCut>;
  postNotes: LiveRows<PostNote>;
  scripts: ProjectScript[];
  /** The chosen script's format (it decides which reading rules apply), or null. */
  scriptFormat: string | null;
  scriptsStatus: 'loading' | 'ready' | 'error';
  scriptId: string | null;
  setScriptId: (id: string) => void;
  scenes: LiveRows<SceneRow>;
  /** Scenes cut from a locked script: they keep their number and are out of the tools (shown on the Scenes tab as OMITTED). */
  omittedScenes: LiveRows<SceneRow>;
  sceneSync: { state: SyncState; error: string | null; run: () => Promise<void> };
  /** Plan the shoot (an ad, article or video script the reader finds no section in): its blank-line blocks become scenes. Null when the script is not one. */
  planShoot: (() => Promise<void>) | null;
  /** media id → linked scene ids, and scene id → linked media ids, from `links`. */
  scenesByMedia: Map<string, string[]>;
  mediaByScene: Map<string, string[]>;
  mediaById: Map<string, Media>;
  /** In a linked split screen: the scene the script's caret is in (changes as the writer moves). */
  followScene: { sceneId: string; at: number } | null;
  /** Take the script to a scene (to a cut note's line, given the note): the other pane in a split screen, else the editor. */
  openInScript: (scene: Pick<SceneRow, 'id' | 'script_id'>, noteId?: string) => void;
  /**
   * A scene was selected here (a sheet head, a strip, an expanded readiness
   * row): in a linked split the script's caret follows, without focus ever
   * leaving this pane. Post-only — outside a split it never navigates, it
   * just marks the scene as the one being attended to (`followScene`).
   * Call it from gestures only, never from an effect.
   */
  attendScene: (scene: Pick<SceneRow, 'id' | 'script_id'>) => void;
  /** The open script's lines per scene id (index 0 is the heading), from its saved text. */
  sceneLines: Map<string, ScriptLineLite[]>;
  /** Ordinals (0-based) of scenes whose read was doubtful. */
  doubtfulSceneOrdinals: Set<number>;
  /** Open another Studio tab or view in place (an empty state's next step). */
  goTo: (tab: StudioTab, view?: ProductionView) => void;
  /** Who is in a scene (upper-case names): its linked characters in the film graph, else the older cast text. */
  castOf: (scene: Pick<SceneRow, 'id'>) => string[];
  /** The ids of who is in a scene, in the same name order as `castOf` (index i of one is index i of the other). */
  castIdsOf: (scene: Pick<SceneRow, 'id'>) => string[];
  /** scene id → how many role-tool records (camera reports, costumes, …) are linked to it, by tool. */
  recordsByScene: Map<string, KindCount[]>;
  /** The card: which entity is open, how to open and close it. */
  cardId: string | null;
  openCard: (entityId: string) => void;
  closeCard: () => void;
}

export interface ScriptLineLite { type: string; text: string; confidence?: number; reasoning?: string; index?: number }

const Ctx = createContext<StudioData | null>(null);

export function useStudio(): StudioData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStudio must be used inside <StudioProvider>');
  return v;
}

const scriptPrefKey = studioScriptPrefKey;

const noNav = () => {};

export function StudioProvider({ project, userId, onNavigate = noNav, children }: { project: Project; userId: string; onNavigate?: (tab: StudioTab, view?: ProductionView) => void; children: React.ReactNode }) {
  const projectId = project.id;
  // The undo stack hides another project's actions while this one is open.
  // Files held back for an Undo that a closed tab never let go of: remove the ones whose rows did not come back.
  useEffect(() => { void sweepHeldFiles(); }, []);
  useEffect(() => {
    setUndoContext('studio', projectId);
    return () => setUndoContext('studio', undefined);
  }, [projectId]);
  const media = useProjectMedia(projectId);
  const links = useSceneMedia(projectId);
  const shots = useProjectShots(projectId);
  const cuts = usePostCuts(projectId);
  const postNotes = usePostNotes(projectId);
  const { scripts, status: scriptsStatus } = useProjectScripts(projectId);

  // Which script's scenes the Studio shows: the last one chosen on this device,
  // else the most recently edited. (A per-device UI preference.)
  const chosen = useDeviceValue(scriptPrefKey(projectId));
  const scriptId = useMemo(() => {
    if (chosen && scripts.some((sc) => sc.id === chosen)) return chosen;
    return scripts[0]?.id ?? null;
  }, [chosen, scripts]);
  const setScriptId = useCallback((id: string) => {
    writeDeviceValue(scriptPrefKey(projectId), id);
  }, [projectId]);

  const scenes = useScriptScenes(scriptId);
  const omittedScenes = useOmittedScenes(scriptId);

  // Bring the scene index up to date with the script's saved text whenever a
  // script is opened here — the editor syncs as you write, this covers edits
  // made elsewhere or before this feature existed.
  // The sync's outcome, tagged with the script it was for: a script without
  // one yet is syncing (it starts as soon as the script is chosen).
  const [sync, setSync] = useState<{ scriptId: string; state: SyncState; error: string | null } | null>(null);
  const syncState: SyncState = !scriptId ? 'idle' : sync?.scriptId === scriptId ? sync.state : 'syncing';
  const syncError = sync?.scriptId === scriptId ? sync.error : null;
  const [parsedScenes, setParsedScenes] = useState<{ scriptId: string; scenes: ScriptLineLite[][] } | null>(null);
  const reloadScenes = scenes.reload; // changes with the script, whose scenes it reloads
  // The cast people have chosen is what the reader knows; the same one the editor reads with.
  const castings = useCastings(projectId);
  const corrections = useReadingCorrections(projectId);
  const locations = useProjectLocations(projectId);
  const lineOverrides = useLineOverrides(scriptId);
  // The suite's priors (the bible a person wrote, the breakdown's cast and things, the roles being cast): project data every member
  // reads the same way, so the scene index stays one reading (lib/scriptos/suite-priors.ts).
  const suitePriors = useSuitePriors(projectId, scriptId);
  const { toast } = useToast();
  useEffect(() => {
    if (suitePriors.failed) toast(`Could not load part of what the project knows (${suitePriors.failed}), so the script may be read without it`, 'error');
  }, [suitePriors.failed, toast]);
  // The shared scene index is built from PROJECT data only (the cast, the "not a character" list, the places, the forced line
  // types). A writer's private reading memory shapes what THEY see in the editor; it must never decide rows the whole crew shares,
  // or two people with different memories would keep overwriting each other's scenes.
  const readContext = () => withSuitePriors(contextFromProject(
    castings.rows, corrections.rows, undefined,
    lineOverrides.rows?.map((r: { line_index: number; forced_type: string; line_text?: string | null }) => ({ line_index: r.line_index, forced_type: r.forced_type, line_text: r.line_text })),
    locations.rows?.map((l: { name: string }) => ({ name: l.name })),
  ), suitePriors.priors);
  const readContextRef = useRef(readContext());
  useLayoutEffect(() => { readContextRef.current = readContext(); });
  // The script's own reading rules (the same ones the editor uses), kept in a ref so the sync callback stays steady.
  const formatsRef = useRef<Record<string, string | null>>({});
  useLayoutEffect(() => { formatsRef.current = Object.fromEntries(scripts.map((sc) => [sc.id, sc.format])); });
  // Scripts whose blocks the person turned into scenes (Plan the shoot). Once there are scenes, a script with no section heading keeps them in step.
  const plannedRef = useRef(new Set<string>());
  const [plannable, setPlannable] = useState<string | null>(null);
  const syncScenes = useCallback((id: string) => Promise.all([fetchScriptContent(id), fetchLatestRevisionSnapshot(id).catch(() => null)])
    .then(async ([text, earlier]) => {
      // The script's latest locked revision is the previous draft: a line it read the same way is likelier read that way again.
      // It is read once and kept (reading-context.ts), and it is project data (not a writer's memory), as the shared scene index needs.
      const context = withPreviousDraft(readContextRef.current, earlier, formatsRef.current[id]);
      const parsed = parseScript(text, readingFormat(formatsRef.current[id]), undefined, { context });
      setParsedScenes({
        scriptId: id,
        scenes: parsed.scenes.map((sc) => parsed.lines.slice(sc.startIndex, sc.endIndex + 1).map((l, i) => ({ type: l.type, text: l.text, confidence: l.confidence, reasoning: l.reasoning, index: l.index ?? i }))),
      });
      // A locked script's scenes carry the numbers it holds (12, 12A); an unlocked one has none to store.
      const held = numbersLocked(parsed.lines) ? sceneNumbers(parsed.lines) : null;
      let toSync: ParsedSceneInput[] = parsed.scenes.map((sc) => ({ ...sc, label: held?.get(sc.startIndex) ?? null }));
      const canPlan = toSync.length === 0 && canPlanSections(formatsRef.current[id], parsed.lines);
      setPlannable(canPlan ? id : null);
      if (canPlan && (plannedRef.current.has(id) || (await studio.listScenes(id)).length > 0)) toSync = planSections(formatsRef.current[id], parsed.lines).scenes;
      await studio.syncScriptScenes(id, toSync);
      await reloadScenes();
      // Scenes count toward the phase milestones and open the Scenes tab.
      announceProgressChange(projectId);
      setSync({ scriptId: id, state: 'synced', error: null });
    })
    .catch((e) => setSync({ scriptId: id, state: 'error', error: e instanceof Error ? e.message : 'Could not read the script' })),
  [projectId, reloadScenes]);
  const planShoot = useCallback(async () => {
    if (!scriptId) return;
    plannedRef.current.add(scriptId);
    setSync({ scriptId, state: 'syncing', error: null });
    await syncScenes(scriptId);
  }, [scriptId, syncScenes]);
  const run = useCallback(async () => {
    if (!scriptId) return;
    setSync({ scriptId, state: 'syncing', error: null });
    await syncScenes(scriptId);
  }, [scriptId, syncScenes]);
  // The shared scene rows are written from a reading that includes the suite's priors, so the sync waits for them (they are null until loaded and the
  // loader never rejects: a part that failed is left out). Synced earlier, a prop the breakdown names was written as a character (the sync adds rows, it does
  // not remove them), and the editor, which reads with the priors, disagreed with the rows the whole crew shares. A change of the priors syncs again.
  useEffect(() => { if (scriptId && suitePriors.priors) void syncScenes(scriptId); }, [scriptId, suitePriors.priors, syncScenes]);

  const { scenesByMedia, mediaByScene } = useMemo(() => {
    const byMedia = new Map<string, string[]>();
    const byScene = new Map<string, string[]>();
    for (const l of links.rows) {
      byMedia.set(l.media_id, [...(byMedia.get(l.media_id) ?? []), l.scene_id]);
      byScene.set(l.scene_id, [...(byScene.get(l.scene_id) ?? []), l.media_id]);
    }
    return { scenesByMedia: byMedia, mediaByScene: byScene };
  }, [links.rows]);
  const mediaById = useMemo(() => new Map(media.rows.map((m) => [m.id, m])), [media.rows]);

  // Split screen, two-way attention: follow the script's caret, and a scene
  // selected here sends the caret to it. The script switch comes first: an
  // editor that switched script with its caret before the first heading
  // still switches this pane's script, and the follow clears.
  const [followScene, setFollowScene] = useState<StudioData['followScene']>(null);
  // Our own last ask, so the editor's answering `scene` is consumed as an
  // echo instead of bouncing the surfaces that follow it.
  const echoRef = useRef<SceneAttention | null>(null);
  useSplitMessages((msg) => {
    if (msg.type !== 'scene') return;
    if (msg.scriptId !== scriptId && scripts.some((sc) => sc.id === msg.scriptId)) setScriptId(msg.scriptId);
    if (!msg.sceneId) { setFollowScene((prev) => (prev === null ? prev : null)); return; }
    if (isEcho(echoRef.current, msg, Date.now())) echoRef.current = null;
    const sceneId = msg.sceneId;
    // The same scene again is not a new move: keep the object, so the
    // surfaces following it do not scroll and re-open for nothing.
    setFollowScene((prev) => (prev?.sceneId === sceneId ? prev : { sceneId, at: Date.now() }));
  });
  const router = useRouter();
  const openInScript = useCallback((scene: Pick<SceneRow, 'id' | 'script_id'>, noteId?: string) => {
    if (!scene.script_id) return;
    if (postToSplit({ type: 'open-scene', scriptId: scene.script_id, sceneId: scene.id, ...(noteId ? { noteId } : {}) })) return;
    router.push(`/editor?script=${scene.script_id}&scene=${scene.id}${noteId ? `&note=${noteId}` : ''}`);
  }, [router]);
  const attendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (attendTimer.current) clearTimeout(attendTimer.current); }, []);
  const attendScene = useCallback((scene: Pick<SceneRow, 'id' | 'script_id'>) => {
    if (!scene.script_id) return;
    const scriptId = scene.script_id;
    const sceneId = scene.id;
    // Optimistic: this pane's surfaces mark the scene at once, split or not.
    setFollowScene((prev) => (prev?.sceneId === sceneId ? prev : { sceneId, at: Date.now() }));
    // Debounced, post-only: a run of selections sends only the last one,
    // and outside a split (or unlinked, where the relay drops it) nothing
    // navigates — selecting a scene is not leaving the Studio.
    if (attendTimer.current) clearTimeout(attendTimer.current);
    attendTimer.current = setTimeout(() => {
      attendTimer.current = null;
      echoRef.current = { scriptId, sceneId, at: Date.now() };
      postToSplit({ type: 'open-scene', scriptId, sceneId, focus: false });
    }, 250);
  }, []);

  // The sync keeps rows in the parsed order, so a row's ordinal is its parsed scene.
  const sceneLines = useMemo(() => {
    const map = new Map<string, ScriptLineLite[]>();
    if (!parsedScenes || parsedScenes.scriptId !== scriptId) return map;
    for (const row of scenes.rows) {
      const lines = row.ordinal != null ? parsedScenes.scenes[row.ordinal] : undefined;
      if (lines) map.set(row.id, lines);
    }
    return map;
  }, [parsedScenes, scriptId, scenes.rows]);

  const storyCharacters = useCharacters(projectId);
  const doubtfulSceneOrdinals = useMemo(() => {
    if (!parsedScenes || parsedScenes.scriptId !== scriptId) return new Set<number>();
    const ordinals = new Set<number>();
    parsedScenes.scenes.forEach((lines, ordinal) => {
      const hasDoubt = lines.some((l) => (l.confidence ?? 100) < 75 && /Decoded as/.test(l.reasoning ?? ''));
      if (hasDoubt) ordinals.add(ordinal);
    });
    return ordinals;
  }, [parsedScenes, scriptId]);
  const recordLinks = useLiveRows<RecordLinkRow>({
    scope: projectId, table: 'production_records', filter: `project_id=eq.${projectId}`,
    load: () => listRecordLinks(projectId!), keyOf: (r) => String(r.id),
    exclude: (r) => !r.scene_ids || r.scene_ids.length === 0,
  });
  const recordsByScn = useMemo(() => recordsByScene(recordLinks.rows), [recordLinks.rows]);
  const sceneCharacterLinks = useSceneCharacters(projectId);
  const castByScn = useMemo(() => castByScene(sceneCharacterLinks.rows, storyCharacters.rows), [sceneCharacterLinks.rows, storyCharacters.rows]);
  const castOf = useCallback((scene: Pick<SceneRow, 'id'>) => castOfScene(scene, castByScn), [castByScn]);
  const castIdsByScn = useMemo(() => castIdsByScene(sceneCharacterLinks.rows, storyCharacters.rows), [sceneCharacterLinks.rows, storyCharacters.rows]);
  const castIdsOf = useCallback((scene: Pick<SceneRow, 'id'>) => castIdsOfScene(scene, castIdsByScn), [castIdsByScn]);

  const wantedCard = new URLSearchParams(useLocationSearch()).get('card');
  const asCardId = (v: string | null) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v.toLowerCase() : null);
  // Arriving on /studio?card=<id> (a mention's chip) opens that card at once; a later change opens the new one.
  const wanted = asCardId(wantedCard);
  const [cardId, setCardId] = useState<string | null>(() => wanted);
  const openCard = useCallback((entityId: string) => { setCardId(entityId); }, []);
  useOnChange(wanted, () => { if (wanted) setCardId(wanted); });
  const closeCard = useCallback(() => setCardId(null), []);

  const viewMode = useViewAs(project.id);
  const value: StudioData = {
    project,
    userId,
    isOwner: effectiveOwner(project.creator_id === userId, viewMode),
    media,
    links,
    shots,
    cuts,
    postNotes,
    scripts,
    scriptFormat: scripts.find((sc) => sc.id === scriptId)?.format ?? null,
    scriptsStatus,
    scriptId,
    setScriptId,
    scenes,
    omittedScenes,
    sceneSync: { state: syncState, error: syncError, run },
    planShoot: plannable && plannable === scriptId && scenes.rows.length === 0 ? planShoot : null,
    scenesByMedia,
    mediaByScene,
    mediaById,
    followScene,
    openInScript,
    attendScene,
    sceneLines,
    doubtfulSceneOrdinals,
    goTo: onNavigate,
    castOf,
    castIdsOf,
    recordsByScene: recordsByScn,
    cardId,
    openCard,
    closeCard,
  };
  return <Ctx.Provider value={value}>{children}<EntityCardHost /></Ctx.Provider>;
}
