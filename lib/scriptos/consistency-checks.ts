// Cross-tool consistency checks (BACKLOG 3.58, plans/2026-12-20-dialogue-and-consistency.md slice 3): what the script and the
// project's other tools disagree about. Pure: plain lists in, findings out, no storage. The character checks that read the script
// alone live in `character-checks.ts`; these need a second source, so each says which two disagree and why it fired.
import { nameKey } from './character-checks';

export type ConsistencyRule = 'cast-without-scene' | 'location-not-in-tool' | 'cut-scene-scheduled' | 'story-days-backwards';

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
  /** The saved character it is about, when it is about one (so a screen can open that card). */
  character?: string;
}

export const CONSISTENCY_LABELS: Record<ConsistencyRule, string> = {
  'cast-without-scene': 'In the cast, in no scene',
  'location-not-in-tool': 'A place the Locations tool lacks',
  'cut-scene-scheduled': 'A cut scene still on the schedule',
  'story-days-backwards': 'Story days that run backwards',
};

/** A stored scene as the Studio holds it (the script's read has no schedule or story day). */
export interface StoredConsistencyScene {
  id: string;
  scene_number: number;
  ordinal?: number | null;
  omitted: boolean;
  shoot_day: number | null;
  story_day: number | null;
  /** A layer of a story told in layers (a flashback): its days are not in present order, so it is left out of the story-day check. */
  story_layer?: string | null;
  removed_at?: string | null;
}

export interface ConsistencyScene {
  id: string;
  sceneNumber: string;
  location: string;
  characters: string[];
}

export interface ConsistencyInput {
  scenes: ConsistencyScene[];
  /** Names on the project's cast list. */
  cast?: string[];
  /** Names in the Locations tool; null or undefined means the tool was not read, so nothing is claimed. */
  locations?: string[] | null;
  /** The Studio's stored scenes; undefined means they were not read, so nothing is claimed about the schedule or the story days. */
  stored?: StoredConsistencyScene[] | null;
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
        character: name,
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

  if (input.stored) {
    const live = input.stored.filter((s) => !s.removed_at).sort((a, b) => (a.ordinal ?? a.scene_number) - (b.ordinal ?? b.scene_number));
    for (const s of live) {
      if (!s.omitted || s.shoot_day == null || s.shoot_day <= 0) continue;
      out.push({
        id: `cut-scene-scheduled:${s.id}`,
        rule: 'cut-scene-scheduled',
        severity: 'warn',
        message: `Scene ${s.scene_number} is cut but is still on shoot day ${s.shoot_day}.`,
        reason: 'The scene is marked omitted, and the schedule still puts it on a shoot day.',
        scene: null,
      });
    }
    let prev: StoredConsistencyScene | null = null;
    for (const s of live) {
      if (s.omitted || s.story_day == null || s.story_layer?.trim()) continue;
      if (prev && s.story_day < (prev.story_day as number)) {
        out.push({
          id: `story-days-backwards:${s.id}`,
          rule: 'story-days-backwards',
          severity: 'info',
          message: `Scene ${s.scene_number} is on story day ${s.story_day}, after scene ${prev.scene_number} on day ${prev.story_day}.`,
          reason: 'Present-line scenes in script order should not go back a story day; mark the scene a flashback (its layer) if it is meant to.',
          scene: null,
        });
      }
      prev = prev && s.story_day < (prev.story_day as number) ? prev : s;
    }
  }

  return out;
}
