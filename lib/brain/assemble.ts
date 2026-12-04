// Assembling the project brain's read outside the Studio (Project Brain
// B3): the same data Readiness and the production views read — scenes and
// who is in them, the breakdown, shots, the schedule, the casting pipeline,
// the paperwork, the money — fetched once through the lib wrappers, so the
// hub and Home can run the one needs-read (needs.ts) without the Studio's
// context. The brief and the guide are the caller's to supply (the hub
// already holds both); everything else is gathered here.
//
// Failure honesty, per domain: the scene bundle is the read's base — if
// any of it fails to load, there is no read at all (null), never a cavern
// drawn from half a project. Each further domain joins only when its whole
// bundle loaded; a domain that failed stays out of the input, so its room
// stays dark (cavern.ts) instead of glowing with an unverified peace.

import { breakdown } from '../breakdown';
import { castByScene } from '../film/cast';
import { dateOfDayMap } from '../film/dates';
import { placeResolver } from '../film/places';
import { studio } from '../studio';
import { locationKey } from '../studio/locations';
import type { ReadinessScene } from '../studio/readiness';
import { getCastingsForProject, listAllCandidates } from '../supabase/casting';
import { getProductionData, getProjectRow } from '../supabase/project-hub';
import { listSigningRequests } from '../supabase/signing';
import type { ProjectNeedsInput } from './needs';

export interface BrainAssembly {
  scenes: ReadinessScene[];
  input: ProjectNeedsInput;
}

/** What the caller already holds: the brief it loaded, the guide it computed. */
export interface BrainExtras {
  brief?: ProjectNeedsInput['brief'];
  guide?: ProjectNeedsInput['guide'];
}

const attempt = async <T,>(p: Promise<T>): Promise<T | null> => {
  try { return await p; } catch { return null; }
};

/** The one assembly: a project's needs-read input, or null when the base read could not be gathered. */
export async function fetchBrainInput(
  projectId: string,
  extras: BrainExtras = {},
): Promise<BrainAssembly | null> {
  // The base bundle — the scene read everything else hangs off.
  const [scenes, characters, links, castings, elements, tags, shots, sheets, days] = await Promise.all([
    attempt(studio.listProjectScenes(projectId)),
    attempt(studio.listCharacters(projectId)),
    attempt(studio.listSceneCharacters(projectId)),
    attempt(getCastingsForProject(projectId)),
    attempt(breakdown.listElements(projectId)),
    attempt(breakdown.listTags(projectId)),
    attempt(studio.listShots(projectId)),
    attempt(studio.listCallSheets(projectId)),
    attempt(studio.listShootDays(projectId)),
  ]);
  if (!scenes || !characters || !links || !castings || !elements || !tags || !shots || !sheets || !days) return null;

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
    cast: new Set(Object.keys(castings)),
    castOf: (scene) => byScene.get(scene.id) ?? [],
    elementsByScene,
    shotsByScene,
    refsByScene: new Map(),
    dateOfDay: dateOfDayMap(days, sheets),
  };
  if (extras.brief) input.brief = extras.brief;
  if (extras.guide) input.guide = extras.guide;

  // References never block a scene, so their failure costs the read nothing.
  const media = await attempt(studio.listSceneMedia(projectId));
  if (media) {
    const refs = new Map<string, number>();
    for (const m of media) refs.set(m.scene_id, (refs.get(m.scene_id) ?? 0) + 1);
    input.refsByScene = refs;
  }

  // Locations: where scenes shoot, and the paperwork's permit half.
  const locations = await attempt(studio.listLocations(projectId));
  if (locations) {
    input.locations = new Map(locations.map((l) => [locationKey(l.name), { status: l.status, permit: l.permit }]));
    input.placeOf = placeResolver(locations);
  }

  // Casting: the pipeline's candidates still in play.
  const candidates = await attempt(listAllCandidates(projectId));
  if (candidates) input.candidates = candidates.map((c) => ({ character_name: c.character_name, status: c.status }));

  // Paperwork: documents, the locations' permits, the cast, the crew — the
  // same bundle PaperworkView reads. It joins only whole.
  const [docs, production] = await Promise.all([
    attempt(studio.listDocuments(projectId)),
    attempt(getProductionData(projectId)),
  ]);
  if (docs && locations && production) {
    input.paperwork = {
      docs,
      locations: locations.map((l) => ({ id: l.id, name: l.name, permit: l.permit })),
      castings: Object.values(castings).map((c) => ({ character_name: c.character_name, crew_user_id: c.crew_user_id })),
      crew: production.crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? '', craft: c.craft })),
    };
  }
  const signing = await attempt(listSigningRequests(projectId));
  if (signing) input.signing = signing.map((r) => ({ status: r.status, title: r.title }));

  // The budget: its lines, its spend, its timesheets, and the owner's
  // approval (which lives on the project row).
  const [lines, spend, hours, projectRow] = await Promise.all([
    attempt(studio.listBudgetLines(projectId)),
    attempt(studio.listExpenses(projectId)),
    attempt(studio.listTimesheets(projectId)),
    attempt(getProjectRow(projectId)),
  ]);
  if (lines && spend && hours && projectRow) {
    input.budget = { lines, spend, hours, approved: projectRow.budget_approved_at != null };
  }

  return { scenes, input };
}
