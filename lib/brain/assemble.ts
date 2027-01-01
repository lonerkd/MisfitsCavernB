// Assembling the project brain's read — the ONE assembly (Project Brain
// B3, completed by Global Brain layer 1): every domain the needs-read
// (needs.ts) accepts, gathered once through the lib wrappers, so the
// hub, Home and the Studio's island all run the same read over the same
// facts and can never argue from private subsets. The scene graph, the
// breakdown, the casting pipeline, the paperwork, the money, the brief
// and the guide — if a surface wants the brain, this is where its input
// comes from.
//
// Caller-held data wins: a surface that already holds the brief or the
// guide (the hub loads both for its own panels) passes them in and the
// assembly does not fetch them again. Everything else the assembly
// fetches itself — the brief from its loaders, the guide computed for
// the viewer the caller names (the guide is a per-person view: their
// profile, their saved progress, their craft on the project).
//
// Failure honesty, per domain: the scene bundle is the read's base — if
// any of it fails to load, there is no read at all (null), never a cavern
// drawn from half a project. Each further domain joins only when its
// whole bundle loaded; a domain that failed stays out of the input, so
// its room stays dark (cavern.ts) instead of glowing with an unverified
// peace.

import { breakdown } from '../breakdown';
import { loadQuestions } from '../brief';
import { loadFormats } from '../formats/formats';
import { listItems } from '../film/items';
import { unitGaps } from './units';
import { implications } from '../brief/core';
import type { Answers } from '../brief/core';
import { castByScene } from '../film/cast';
import { dateOfDayMap } from '../film/dates';
import { placeResolver } from '../film/places';
import { loadGuideProgress } from '../guides';
import { computeGuide, workflowById, type GuideView } from '../guides/engine';
import { departmentOf } from '../guides/steps';
import { pickWorkflow } from '../guides/workflows';
import { loadUiPrefs } from '../os/uiPrefs';
import type { ProjectSignals } from '../os/progress';
import { studio } from '../studio';
import { locationKey } from '../studio/locations';
import type { ReadinessScene } from '../studio/readiness';
import type { StripScene } from '../studio/stripboard';
import { castingName, nameMapOf } from '../film/casting-names';
import { getCastingsForProject, listAllCandidates } from '../supabase/casting';
import { getMyCraftOn } from '../supabase/crew-management';
import { getProductionData, getProjectRow } from '../supabase/project-hub';
import { readAnswers } from '../os/facts';
import { readSignals } from '../supabase/progress';
import { listSigningRequests } from '../supabase/signing';
import type { ProjectNeedsInput } from './needs';

export interface BrainAssembly {
  scenes: ReadinessScene[];
  input: ProjectNeedsInput;
  /**
   * The stripboard's raw material (D-2's lane): the full scene rows the
   * proposal packs, and whether a board has already started — scenes
   * spread over more than one day, or a call sheet already sent. The
   * proposal is only ever offered while no board has started.
   */
  /** `placeOf` is the board's own reading of each scene's place; absent when the locations could not be read. */
  strip: { scenes: StripScene[]; started: boolean; placeOf?: (scene: StripScene) => string };
  /** The project's own row, when it loaded (the budget's approval reads it): a surface that needs its settings takes them from here instead of reading the row again. */
  project?: { settings: unknown } | null;
}

/**
 * Who the read is for, when the caller knows them: the guide is computed
 * from this viewer's own profile and progress, so a surface that wants
 * guide needs in the shared read names its viewer here.
 */
export interface BrainViewerContext {
  userId: string | null;
  isOwner: boolean;
  /** The viewer's role words ('Director', 'Editor') — their department when they hold no craft on the project. */
  role: string | null;
}

/** What the caller already holds: the brief it loaded, the guide it computed, the viewer it serves. */
export interface BrainExtras {
  brief?: ProjectNeedsInput['brief'];
  guide?: ProjectNeedsInput['guide'];
  viewer?: BrainViewerContext;
}

const attempt = async <T,>(p: Promise<T>): Promise<T | null> => {
  try { return await p; } catch { return null; }
};

/**
 * The guide for one viewer, computed the way the GuidePanel computes it
 * (useGuideView): their guide profile from their preferences, their
 * saved progress on this project, the workflow that fits, their craft
 * (or role) as their department. Null when any piece failed to load or
 * no guide applies to them — the domain stays out of the read either
 * way, honestly.
 */
async function guideForViewer(
  projectId: string,
  viewer: BrainViewerContext,
  signals: ProjectSignals,
  answers: Answers | undefined,
): Promise<GuideView | null> {
  const [prefs, progress] = await Promise.all([
    attempt(loadUiPrefs()),
    attempt(loadGuideProgress(projectId)),
  ]);
  const profile = prefs?.guide ?? null;
  if (!profile || !progress) return null;
  // On someone else's project, the guide follows your craft on it.
  let craft: string | null = null;
  if (!viewer.isOwner && viewer.userId) {
    craft = await attempt(getMyCraftOn(projectId, viewer.userId));
  }
  const workflow = workflowById(progress.workflow)
    ?? pickWorkflow(signals.project_type, profile.experience ?? 'some', viewer.isOwner);
  const structure = typeof answers?.structure === 'string' ? answers.structure : null;
  return computeGuide({
    workflow, profile, signals, ticked: progress.done, structure,
    dept: departmentOf(craft ?? viewer.role),
  });
}

// The shared read. Home draws one brain line per project and the island
// reads the same project again, each a ~25-query assembly: on a profile with
// several projects that was a hundred-plus requests on every load and every
// window focus. A surface that only needs the viewer's read (no held brief or
// guide) asks for `shared`: concurrent asks for the same project and viewer
// ride one assembly, a fresh one is reused for a short while, and at most two
// assemblies run at once, so the page's own requests are not starved.
const SHARED_TTL_MS = 10_000;
const SHARED_MAX_RUNNING = 2;
const sharedReads = new Map<string, { at: number; promise: Promise<BrainAssembly | null> }>();
let running = 0;
const waiting: Array<() => void> = [];

async function throttled<T>(job: () => Promise<T>): Promise<T> {
  if (running >= SHARED_MAX_RUNNING) await new Promise<void>((go) => waiting.push(go));
  running += 1;
  try {
    return await job();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

/** Forget the shared reads (the route changed, a save changed the read, or a test). One project, or all. */
export function clearSharedBrainReads(projectId?: string): void {
  if (!projectId) { sharedReads.clear(); pendingReads.clear(); return; }
  pendingReads.delete(projectId);
  for (const key of [...sharedReads.keys()]) if (key.startsWith(`${projectId}|`)) sharedReads.delete(key);
}

/** The one assembly: a project's needs-read input, or null when the base read could not be gathered. */
export async function fetchBrainInput(
  projectId: string,
  extras: BrainExtras = {},
  opts: { shared?: boolean } = {},
): Promise<BrainAssembly | null> {
  // Only a viewer-only ask can be shared: a held brief or guide makes the read the caller's own.
  if (!opts.shared || extras.brief || extras.guide) return assemble(projectId, extras);
  const v = extras.viewer;
  const key = `${projectId}|${v?.userId ?? ''}|${v?.isOwner ? 1 : 0}|${v?.role ?? ''}`;
  const hit = sharedReads.get(key);
  // A pending read is always reusable; a settled one for the TTL after it settled.
  if (hit && Date.now() - hit.at < SHARED_TTL_MS) return hit.promise;
  const entry = { at: Number.POSITIVE_INFINITY, promise: null as unknown as Promise<BrainAssembly | null> };
  const promise = throttled(() => assemble(projectId, extras));
  entry.promise = promise;
  sharedReads.set(key, entry);
  const forget = () => { if (sharedReads.get(key) === entry) sharedReads.delete(key); };
  // The TTL starts when the read lands. A failed or empty read is not kept: the next ask tries again.
  void promise.then((r) => { if (r) entry.at = Date.now(); else forget(); }, forget);
  return promise;
}

// The project's own rows: the same for every viewer and every caller. A read
// already out for the project is joined, never started twice (the project
// page's hub and its island used to read every table side by side, a third
// time when the brief landed). Only the pending read is shared: once it lands
// the next ask reads fresh, so a save always shows on the next read.
type ProjectReads = {
  scenes: Awaited<ReturnType<typeof studio.listProjectScenes>>;
  characters: Awaited<ReturnType<typeof studio.listCharacters>>;
  links: Awaited<ReturnType<typeof studio.listSceneCharacters>>;
  castings: Awaited<ReturnType<typeof getCastingsForProject>>;
  elements: Awaited<ReturnType<typeof breakdown.listElements>>;
  tags: Awaited<ReturnType<typeof breakdown.listTags>>;
  shots: Awaited<ReturnType<typeof studio.listShots>>;
  sheets: Awaited<ReturnType<typeof studio.listCallSheets>>;
  days: Awaited<ReturnType<typeof studio.listShootDays>>;
  signals: Awaited<ReturnType<typeof readSignals>> | null;
  media: Awaited<ReturnType<typeof studio.listSceneMedia>> | null;
  locations: Awaited<ReturnType<typeof studio.listLocations>> | null;
  candidates: Awaited<ReturnType<typeof listAllCandidates>> | null;
  docs: Awaited<ReturnType<typeof studio.listDocuments>> | null;
  production: Awaited<ReturnType<typeof getProductionData>> | null;
  signing: Awaited<ReturnType<typeof listSigningRequests>> | null;
  lines: Awaited<ReturnType<typeof studio.listBudgetLines>> | null;
  spend: Awaited<ReturnType<typeof studio.listExpenses>> | null;
  hours: Awaited<ReturnType<typeof studio.listTimesheets>> | null;
  projectRow: Awaited<ReturnType<typeof getProjectRow>> | null;
};
const pendingReads = new Map<string, Promise<ProjectReads | null>>();

function projectReads(projectId: string): Promise<ProjectReads | null> {
  const out = pendingReads.get(projectId);
  if (out) return out;
  const read = readProject(projectId);
  pendingReads.set(projectId, read);
  const done = () => { if (pendingReads.get(projectId) === read) pendingReads.delete(projectId); };
  void read.then(done, done);
  return read;
}

async function readProject(projectId: string): Promise<ProjectReads | null> {
  // The base bundle — the scene read everything else hangs off. The
  // project's signals ride along: not part of the base (the scene read
  // stands without them), but the brief's format and the guide's ground
  // both come from them.
  const [scenes, characters, links, castings, elements, tags, shots, sheets, days, signals] = await Promise.all([
    attempt(studio.listProjectScenes(projectId)),
    attempt(studio.listCharacters(projectId)),
    attempt(studio.listSceneCharacters(projectId)),
    attempt(getCastingsForProject(projectId)),
    attempt(breakdown.listElements(projectId)),
    attempt(breakdown.listTags(projectId)),
    attempt(studio.listShots(projectId)),
    attempt(studio.listCallSheets(projectId)),
    attempt(studio.listShootDays(projectId)),
    attempt(readSignals(projectId)),
  ]);
  if (!scenes || !characters || !links || !castings || !elements || !tags || !shots || !sheets || !days) return null;
  // References never block a scene, so their failure costs the read nothing.
  const media = await attempt(studio.listSceneMedia(projectId));
  const locations = await attempt(studio.listLocations(projectId));
  const candidates = await attempt(listAllCandidates(projectId));
  const [docs, production] = await Promise.all([
    attempt(studio.listDocuments(projectId)),
    attempt(getProductionData(projectId)),
  ]);
  const signing = await attempt(listSigningRequests(projectId));
  const [lines, spend, hours, projectRow] = await Promise.all([
    attempt(studio.listBudgetLines(projectId)),
    attempt(studio.listExpenses(projectId)),
    attempt(studio.listTimesheets(projectId)),
    attempt(getProjectRow(projectId)),
  ]);
  return {
    scenes, characters, links, castings, elements, tags, shots, sheets, days, signals,
    media, locations, candidates, docs, production, signing, lines, spend, hours, projectRow,
  };
}

async function assemble(
  projectId: string,
  extras: BrainExtras,
): Promise<BrainAssembly | null> {
  const reads = await projectReads(projectId);
  if (!reads) return null;
  const {
    scenes, characters, links, castings, elements, tags, shots, sheets, days, signals,
    media, locations, candidates, docs, production, signing, lines, spend, hours, projectRow,
  } = reads;

  const byScene = castByScene(links, characters);
  const elementById = new Map(elements.map((e) => [e.id, e]));
  const elementsByScene = new Map<string, Array<{ name: string; status: 'needed' | 'sourcing' | 'ready' }>>();
  for (const t of tags) {
    const e = elementById.get(t.element_id);
    if (!e) continue;
    const list = elementsByScene.get(t.scene_id) ?? [];
    list.push({ name: e.name, status: e.status });
    elementsByScene.set(t.scene_id, list);
  }
  const shotsByScene = new Map<string, number>();
  for (const sh of shots) shotsByScene.set(sh.scene_id, (shotsByScene.get(sh.scene_id) ?? 0) + 1);

  const input: ProjectNeedsInput = {
    cast: new Set(Object.values(castings).map((c) => castingName(c, nameMapOf(characters)))),
    castOf: (scene) => byScene.get(scene.id) ?? [],
    elementsByScene,
    shotsByScene,
    refsByScene: new Map(),
    dateOfDay: dateOfDayMap(days, sheets),
  };

  // The brief: the caller's own when it holds one (the hub's reloads on
  // every answer); otherwise the catalogue and the project's answers,
  // with the format the signals name. It joins only whole — questions
  // without answers, or either without the format they are filtered
  // by, would be a read nobody verified.
  if (extras.brief) {
    input.brief = extras.brief;
  } else if (signals) {
    const [questions, answers] = await Promise.all([
      attempt(loadQuestions()),
      attempt(readAnswers(projectId)),
    ]);
    if (questions && answers) {
      input.brief = { questions, answers, format: signals.project_type };
    }
  }

  if (media) {
    const refs = new Map<string, number>();
    for (const m of media) refs.set(m.scene_id, (refs.get(m.scene_id) ?? 0) + 1);
    input.refsByScene = refs;
  }

  // Locations: where scenes shoot, and the paperwork's permit half.
  if (locations) {
    input.locations = new Map(locations.map((l) => [locationKey(l.name), { status: l.status, permit: l.permit }]));
    input.placeOf = placeResolver(locations);
  }

  // Casting: the pipeline's candidates still in play.
  if (candidates) input.candidates = candidates.map((c) => ({ character_name: c.character_name, status: c.status }));

  // Paperwork: documents, the locations' permits, the cast, the crew — the
  // same bundle PaperworkView reads. It joins only whole.
  if (docs && locations && production) {
    input.paperwork = {
      docs,
      locations: locations.map((l) => ({ id: l.id, name: l.name, permit: l.permit })),
      castings: Object.values(castings).map((c) => ({ character_name: c.character_name, crew_user_id: c.crew_user_id })),
      crew: production.crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? '', craft: c.craft })),
    };
  }
  // Staffing (Run D D3): crafts the brief implies that no confirmed crew
  // member holds, plus the open posts / candidates the signals counted.
  // Joins only when the brief and the crew list both loaded.
  if (input.brief && production) {
    const implied = implications(input.brief.questions, input.brief.answers, input.brief.format).crafts;
    const held = new Set(production.crew.filter((c) => c.status === 'confirmed').map((c) => c.craft).filter(Boolean));
    input.staffing = {
      missingCrafts: implied.filter((craft) => !held.has(craft)),
      openPosts: signals?.job_posts_open ?? 0,
      candidates: signals?.casting_candidates ?? (candidates?.length ?? 0),
    };
  }
  // The things the project keeps: units that lack an answer to a question their kind declares. Joins only when the items, the
  // formats (they declare the kinds) and the project row (its own kinds and packs) loaded.
  const [items, formats] = await Promise.all([attempt(listItems(projectId)), attempt(loadFormats())]);
  if (items && formats && projectRow && signals) {
    input.units = unitGaps(signals.project_type, (projectRow as { settings?: unknown }).settings, formats, items,
      extras.viewer && !extras.viewer.isOwner ? departmentOf(extras.viewer.role) : null);
  }
  if (signals?.skip_needs?.length) input.skip = signals.skip_needs;
  if (signals) input.facts = { signals, answers: input.brief?.answers ?? signals.answers ?? {} };
  if (signing) input.signing = signing.map((r) => ({ status: r.status, title: r.title }));

  // The budget: its lines, its spend, its timesheets, and the owner's
  // approval (which lives on the project row).
  if (lines && spend && hours && projectRow) {
    input.budget = { lines, spend, hours, approved: projectRow.budget_approved_at != null };
  }

  // The guide: the caller's own computed view when it holds one (the
  // hub's panel and the brain share that one computation); otherwise
  // computed here for the named viewer, from the same pieces.
  if (extras.guide) {
    input.guide = extras.guide;
  } else if (extras.viewer && signals) {
    const view = await attempt(guideForViewer(projectId, extras.viewer, signals, input.brief?.answers));
    if (view) input.guide = view;
  }

  const strip = {
    scenes: scenes.map((s) => ({
      id: s.id, scene_number: s.scene_number, heading: s.heading, title: s.title,
      location: s.location, location_id: s.location_id, time_of_day: s.time_of_day,
      est_duration: s.est_duration, shoot_day: s.shoot_day, status: s.status,
    })),
    started: new Set(scenes.map((s) => s.shoot_day ?? 1)).size > 1 || sheets.some((sh) => sh.issued_at != null),
    placeOf: locations ? placeResolver(locations) : undefined,
  };

  return { scenes, input, strip, project: projectRow };
}
