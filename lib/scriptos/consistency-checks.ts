// Cross-tool consistency checks (BACKLOG 3.58, plans/2026-12-20-dialogue-and-consistency.md slice 3): what the script and the
// project's other tools disagree about. Pure: plain lists in, findings out, no storage. The character checks that read the script
// alone live in `character-checks.ts`; these need a second source, so each says which two disagree and why it fired.
import { nameKey } from './character-checks';

export type ConsistencyRule = 'cast-without-scene' | 'location-not-in-tool' | 'scheduled-scene-cut' | 'story-day-order';

export interface ConsistencyFinding {
  /** Stable across edits (rule plus what it is about), so a dismissal survives the data changing. */
  id: string;
  rule: ConsistencyRule;
  severity: 'warn' | 'info';
  message: string;
  /** Why the check fired, in plain words. */
  reason: string;
  /** The scene (0-based) it points at, when it has one. */
  scene: number | null;
}

export const CONSISTENCY_LABELS: Record<ConsistencyRule, string> = {
  'cast-without-scene': 'In the cast, in no scene',
  'location-not-in-tool': 'A place the Locations tool lacks',
  'scheduled-scene-cut': 'Scheduled, but no longer in the script',
  'story-day-order': 'Story days run backwards',
};

export interface ConsistencyScene {
  id: string;
  sceneNumber: string;
  location: string;
  characters: string[];
  /** The story day this scene sits on, when the project records one. */
  storyDay?: number | null;
  /** A layer of a story told in layers; order is only compared inside one layer. */
  frame?: string;
}

export interface ConsistencyInput {
  scenes: ConsistencyScene[];
  /** Names on the project's cast list. */
  cast?: string[];
  /** Names in the Locations tool; null or undefined means the tool was not read, so nothing is claimed. */
  locations?: string[] | null;
  /** Shoot days and the scene ids each one schedules; null or undefined means no schedule was read. */
  shootDays?: { day: number; sceneIds: string[] }[] | null;
}

const label = (s: ConsistencyScene) => (s.sceneNumber ? `scene ${s.sceneNumber}` : 'a scene');
const placeKey = (n: string) => nameKey(n.replace(/^(?:INT\.?\/EXT\.?|EXT\.?\/INT\.?|I\/E|INT\.?|EXT\.?)\s+/i, ''));
/** A room of a place ("DOCK OFFICE - HARBOR TOWN" after "DOCK OFFICE") counts as the place it starts with. */
const placeKeys = (n: string) => {
  const whole = placeKey(n);
  const head = placeKey(n.split(/\s+-\s+/)[0] ?? n);
  return head && head !== whole ? [whole, head] : [whole];
};

export function checkConsistency(input: ConsistencyInput): ConsistencyFinding[] {
  const { scenes } = input;
  const out: ConsistencyFinding[] = [];

  if (input.cast) {
    const inScript = new Set(scenes.flatMap((s) => s.characters.map(nameKey)));
    for (const name of input.cast) {
      const key = nameKey(name);
      if (!key || inScript.has(key)) continue;
      out.push({
        id: `cast-without-scene:${key}`,
        rule: 'cast-without-scene',
        severity: 'info',
        message: `${name} is on the cast list but is in no scene.`,
        reason: 'No scene of the script names this person among its characters.',
        scene: null,
      });
    }
  }

  if (input.locations) {
    const known = new Set(input.locations.flatMap(placeKeys));
    const seen = new Set<string>();
    scenes.forEach((s, i) => {
      const keys = s.location ? placeKeys(s.location) : [];
      if (!keys.length || keys.some((k) => known.has(k)) || seen.has(keys[0])) return;
      seen.add(keys[0]);
      out.push({
        id: `location-not-in-tool:${keys[0]}`,
        rule: 'location-not-in-tool',
        severity: 'warn',
        message: `${s.location} is used in ${label(s)} but is not in Locations.`,
        reason: 'The script heading names a place no record in the Locations tool matches.',
        scene: i,
      });
    });
  }

  if (input.shootDays) {
    const live = new Set(scenes.map((s) => s.id));
    for (const d of input.shootDays) {
      for (const id of d.sceneIds) {
        if (live.has(id)) continue;
        out.push({
          id: `scheduled-scene-cut:${d.day}:${id}`,
          rule: 'scheduled-scene-cut',
          severity: 'warn',
          message: `Shoot day ${d.day} schedules a scene that is no longer in the script.`,
          reason: 'The scene id on this day matches no scene of the script as it stands.',
          scene: null,
        });
      }
    }
  }

  const lastByFrame = new Map<string, { day: number; at: number }>();
  scenes.forEach((s, i) => {
    if (typeof s.storyDay !== 'number') return;
    const frame = s.frame ?? '';
    const prev = lastByFrame.get(frame);
    if (prev && s.storyDay < prev.day) {
      out.push({
        id: `story-day-order:${s.id}`,
        rule: 'story-day-order',
        severity: 'info',
        message: `${label(s)} is on story day ${s.storyDay}, after a scene on day ${prev.day}.`,
        reason: 'Scenes run in script order, so a story day that drops back reads as a flashback or a mistake; mark it if it is on purpose.',
        scene: i,
      });
    }
    lastByFrame.set(frame, { day: s.storyDay, at: i });
  });

  return out;
}
