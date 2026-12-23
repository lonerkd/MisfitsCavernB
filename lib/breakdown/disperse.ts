// Dispersal (D-1): what the script proves, offered where the work happens.
//
// suggestForScene knows, per scene, which elements its action names — but
// until now that knowledge only surfaced as marks inside the editor, so the
// Breakdown board opened empty on every imported script and waited for
// hand-tagging (the dispersal audit, Dec 4, 2026: on THE USEFUL DEAD the
// board's 48 elements existed only because they were written in by hand).
// This runs the same suggester over the whole project and aggregates by
// element: every suggestion arrives with the scenes it was found in and a
// weight — coverage, with certainty first — so the board can offer them
// ranked, and the brain's suggestion lane (D-2) can rank the same list.
// Suggestions are offered, never written: accepting one tags it, through
// the same tag path a hand tag takes.

import {
  nameKey, suggestForScene,
  type BreakdownCategory, type BreakdownElement, type BreakdownMemory, type SceneElementTag, type Suggestion,
} from './core';

export interface ProjectSuggestion {
  name: string;
  categoryId: string;
  /** The strongest reason any scene offered it: mentioned and remembered outrank detected. */
  reason: Suggestion['reason'];
  /** Every scene whose action offered it, in the order given. */
  sceneIds: string[];
  /** Coverage weighted by certainty — the ranking the board and the brain share. */
  weight: number;
}

const REASON_WEIGHT: Record<Suggestion['reason'], number> = { mentioned: 1, remembered: 1, detected: 0.5, noticed: 0.5 };
const REASON_RANK: Record<Suggestion['reason'], number> = { mentioned: 2, remembered: 2, detected: 1, noticed: 1 };

export interface DispersalScene {
  id: string;
  actionText: string;
  characters: string[];
  /** The reader's confidence in this scene's read (0–100); low confidence suppresses detected suggestions. */
  confidence?: number;
}

export function suggestForProject(input: {
  scenes: DispersalScene[];
  elements: BreakdownElement[];
  categories: BreakdownCategory[];
  tags: SceneElementTag[];
  dismissed: Set<string>;
  memory?: BreakdownMemory;
}): ProjectSuggestion[] {
  const taggedByScene = new Map<string, Set<string>>();
  for (const t of input.tags) {
    const set = taggedByScene.get(t.scene_id) ?? new Set<string>();
    set.add(t.element_id);
    taggedByScene.set(t.scene_id, set);
  }
  const byKey = new Map<string, ProjectSuggestion>();
  for (const scene of input.scenes) {
    const found = suggestForScene({
      actionText: scene.actionText,
      characters: scene.characters,
      taggedElementIds: taggedByScene.get(scene.id) ?? new Set<string>(),
      elements: input.elements,
      categories: input.categories,
      dismissed: input.dismissed,
      memory: input.memory,
      confidence: scene.confidence,
    });
    for (const s of found) {
      const k = nameKey(s.name);
      if (!k) continue;
      const weight = REASON_WEIGHT[s.reason];
      const existing = byKey.get(k);
      if (!existing) {
        byKey.set(k, { name: s.name, categoryId: s.categoryId, reason: s.reason, sceneIds: [scene.id], weight });
      } else {
        existing.sceneIds.push(scene.id);
        existing.weight += weight;
        if (REASON_RANK[s.reason] > REASON_RANK[existing.reason]) existing.reason = s.reason;
      }
    }
  }
  // Certainty first — the sure tags lead — then coverage within the tier.
  return [...byKey.values()].sort((a, b) =>
    REASON_RANK[b.reason] - REASON_RANK[a.reason]
    || b.weight - a.weight
    || b.sceneIds.length - a.sceneIds.length
    || a.name.localeCompare(b.name));
}
