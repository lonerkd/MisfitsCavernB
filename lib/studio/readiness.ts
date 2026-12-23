// Is a scene ready to shoot? Read from the project's own data — who's cast,
// what the breakdown says is still needed, the shot list, the schedule and
// the references — never ticked by hand. Pure, so the board, tests and any
// future report compute it the same way.

import { locationReadiness, placeName } from './locations';

export type CheckId = 'cast' | 'location' | 'elements' | 'shots' | 'date' | 'refs' | 'script';
export type CheckState = 'done' | 'todo' | 'none';

export interface ReadinessCheck {
  id: CheckId;
  label: string;
  state: CheckState;
  /** What's missing, in a few words ("Cast MAYA, DEV"). Empty when done. */
  detail: string;
  /** References help but don't block a shoot day. */
  optional?: boolean;
}

export type SceneState = 'wrapped' | 'shot' | 'ready' | 'blocked';

export interface SceneReadiness {
  sceneId: string;
  state: SceneState;
  checks: ReadinessCheck[];
  /** Required checks done / required checks that apply. */
  done: number;
  total: number;
  /** The first thing to fix, for the summary line. */
  blocker: ReadinessCheck | null;
}

export interface ReadinessScene {
  id: string;
  status: string | null;
  shoot_day: number | null;
  /** From the heading (INT. HARBOR - NIGHT → HARBOR). */
  location?: string | null;
  location_id?: string | null;
}

export interface ReadinessInput {
  /** Character names (upper case) that have someone cast. */
  cast: Set<string>;
  /** Who is in a scene (graph first). Defaults to the scene's cast text. */
  castOf?: (scene: ReadinessScene) => string[];
  /** Breakdown element statuses tagged in each scene. */
  elementsByScene: Map<string, Array<{ name: string; status: 'needed' | 'sourcing' | 'ready' }>>;
  shotsByScene: Map<string, number>;
  refsByScene: Map<string, number>;
  /** Shoot day → its date: the day's own, else its call sheet's (`dateOfDayMap`). */
  dateOfDay: Map<number, string>;
  /** Location records by name (upper case); absent → the check doesn't apply. */
  locations?: Map<string, { status: string; permit: string }>;
  /** Where a scene shoots (graph first). Defaults to the heading's text. */
  placeOf?: (scene: ReadinessScene) => string;
  /** Scene ids whose read was doubtful (deep brain). */
  doubtfulScenes?: Set<string>;
}

const list = (names: string[], max = 3) =>
  names.length <= max ? names.join(', ') : `${names.slice(0, max).join(', ')} +${names.length - max}`;

function locationCheck(scene: ReadinessScene, input: ReadinessInput): ReadinessCheck {
  const name = input.placeOf ? input.placeOf(scene) : placeName(scene.location);
  if (!name || !input.locations) return { id: 'location', label: 'Location', state: 'none', detail: '' };
  const r = locationReadiness(name, input.locations.get(name));
  return { id: 'location', label: 'Location', state: r.ready ? 'done' : 'todo', detail: r.detail };
}

/** The checks every scene row shows, in the order its dots run; the key above the list reads from this. */
export const READINESS_CHECKS: readonly { id: CheckId; label: string; optional?: boolean }[] = [
  { id: 'cast', label: 'Cast' },
  { id: 'location', label: 'Location' },
  { id: 'elements', label: 'Breakdown' },
  { id: 'shots', label: 'Shots' },
  { id: 'date', label: 'Date' },
  { id: 'refs', label: 'References', optional: true },
  { id: 'script', label: 'Script read', optional: true },
];

export function sceneReadiness(scene: ReadinessScene, input: ReadinessInput): SceneReadiness {
  const characters = (input.castOf ?? (() => []))(scene);
  const uncast = characters.filter((c) => !input.cast.has(c));
  const elements = input.elementsByScene.get(scene.id) ?? [];
  const pending = elements.filter((e) => e.status !== 'ready');
  const shots = input.shotsByScene.get(scene.id) ?? 0;
  const refs = input.refsByScene.get(scene.id) ?? 0;
  const day = scene.shoot_day ?? null;
  const date = day != null ? input.dateOfDay.get(day) : undefined;

  const checks: ReadinessCheck[] = [
    characters.length === 0
      ? { id: 'cast', label: 'Cast', state: 'none', detail: '' }
      : { id: 'cast', label: 'Cast', state: uncast.length ? 'todo' : 'done', detail: uncast.length ? `Cast ${list(uncast)}` : '' },
    locationCheck(scene, input),
    elements.length === 0
      ? { id: 'elements', label: 'Breakdown', state: 'todo', detail: 'Not broken down' }
      : {
          id: 'elements', label: 'Breakdown', state: pending.length ? 'todo' : 'done',
          detail: pending.length ? `${pending.length} of ${elements.length} not ready: ${list(pending.map((e) => e.name))}` : '',
        },
    { id: 'shots', label: 'Shots', state: shots > 0 ? 'done' : 'todo', detail: shots > 0 ? '' : 'No shots planned' },
    {
      id: 'date', label: 'Date', state: date ? 'done' : 'todo',
      detail: date ? '' : day != null ? `Day ${day} has no date` : 'Not scheduled',
    },
    { id: 'refs', label: 'References', state: refs > 0 ? 'done' : 'todo', detail: refs > 0 ? '' : 'No references', optional: true },
    { id: 'script', label: 'Script read', state: input.doubtfulScenes?.has(scene.id) ? 'todo' : 'done', detail: input.doubtfulScenes?.has(scene.id) ? 'Doubtful read — review the script' : '', optional: true },
  ];

  const required = checks.filter((c) => !c.optional && c.state !== 'none');
  const done = required.filter((c) => c.state === 'done').length;
  const blocker = required.find((c) => c.state === 'todo') ?? null;
  const state: SceneState = scene.status === 'wrapped' ? 'wrapped' : scene.status === 'shot' ? 'shot' : blocker ? 'blocked' : 'ready';
  return { sceneId: scene.id, state, checks, done, total: required.length, blocker };
}

export interface ReadinessDay {
  day: number;
  date: string | null;
  scenes: SceneReadiness[];
  ready: number;
  blocked: number;
}

/** Scenes grouped by shoot day (in day order), then the unscheduled. */
export function readinessByDay(scenes: ReadinessScene[], input: ReadinessInput): ReadinessDay[] {
  const byDay = new Map<number, SceneReadiness[]>();
  for (const sc of scenes) {
    const day = sc.shoot_day ?? 0;
    const r = sceneReadiness(sc, input);
    const bucket = byDay.get(day);
    if (bucket) bucket.push(r); else byDay.set(day, [r]);
  }
  return Array.from(byDay.entries())
    .sort((a, b) => (a[0] || Infinity) - (b[0] || Infinity))
    .map(([day, rs]) => ({
      day,
      date: input.dateOfDay.get(day) ?? null,
      scenes: rs,
      ready: rs.filter((r) => r.state === 'ready').length,
      blocked: rs.filter((r) => r.state === 'blocked').length,
    }));
}

/**
 * The shoot day to prepare for: the first dated day from today with scenes
 * still to shoot, else the first undated day with scenes still to shoot.
 */
export function nextShootDay(days: ReadinessDay[], today: string): ReadinessDay | null {
  const open = days.filter((d) => d.day > 0 && d.scenes.some((r) => r.state === 'ready' || r.state === 'blocked'));
  return open.filter((d) => d.date && d.date >= today).sort((a, b) => a.date!.localeCompare(b.date!))[0]
    ?? open.find((d) => !d.date)
    ?? null;
}
