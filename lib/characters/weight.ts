// Character weight (D-4): what the script proves about who carries it.
//
// The index knows exactly who is in which scenes and who speaks — on
// THE USEFUL DEAD, Iris in 72 of 184 scenes, Vincent 32 — but that weight
// reached nobody: casting started blank and character cards opened empty
// (the dispersal audit, Dec 4, 2026). This computes the weight from the
// parsed lines, once, for every surface that needs it: presence (scenes
// present in), voice (dialogue lines), span (first and last appearance)
// and share. Data, not opinion — the ranking a casting board sorts by
// and the first line of a character card.

export interface WeightSceneLine { type: string; text: string }
export interface WeightScene { sceneNumber: number; lines: WeightSceneLine[] }

export interface CharacterWeight {
  /** As the script writes them, normalised (upper-case, no (CONT'D)). */
  name: string;
  scenes: number;
  dialogue: number;
  firstScene: number;
  lastScene: number;
  /** scenes / the script's scene count, 0–1. */
  share: number;
}

/** "IRIS (CONT'D)" and "IRIS (V.O.)" are Iris. */
export function speakerKey(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}

/** The weights as a lookup by normalised name — the shape surfaces consume. */
export function weightsByName(scenes: WeightScene[]): Map<string, CharacterWeight> {
  return new Map(characterWeights(scenes).map((w) => [w.name, w]));
}

export function characterWeights(scenes: WeightScene[]): CharacterWeight[] {
  const byName = new Map<string, { scenes: Set<number>; dialogue: number; first: number; last: number }>();
  const note = (name: string, sceneNumber: number) => {
    const w = byName.get(name) ?? { scenes: new Set<number>(), dialogue: 0, first: sceneNumber, last: sceneNumber };
    w.scenes.add(sceneNumber);
    w.first = Math.min(w.first, sceneNumber);
    w.last = Math.max(w.last, sceneNumber);
    byName.set(name, w);
    return w;
  };
  for (const scene of scenes) {
    let speaker: string | null = null;
    for (const line of scene.lines) {
      if (line.type === 'character' || line.type === 'cue') {
        const name = speakerKey(line.text);
        if (name) { speaker = name; note(name, scene.sceneNumber); }
      } else if (line.type === 'dialogue' && speaker) {
        note(speaker, scene.sceneNumber).dialogue += 1;
      } else if (line.type !== 'parenthetical') {
        // Action, headings and transitions break the cue→dialogue run.
        if (line.type === 'action' || line.type === 'heading' || line.type === 'transition') speaker = null;
      }
    }
  }
  const total = scenes.length;
  return [...byName.entries()]
    .map(([name, w]) => ({
      name,
      scenes: w.scenes.size,
      dialogue: w.dialogue,
      firstScene: w.first,
      lastScene: w.last,
      share: total ? w.scenes.size / total : 0,
    }))
    .sort((a, b) => b.scenes - a.scenes || b.dialogue - a.dialogue || a.name.localeCompare(b.name));
}
