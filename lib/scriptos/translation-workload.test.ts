import { describe, expect, it } from 'vitest';
import { parseScript } from './parser';
import { translationWorkload } from './translation-workload';

const SCRIPT = `INT. KITCHEN - NIGHT

Rain on the glass. Maya waits.

MAYA
Still up.

ABUELA (Spanish)
Ven a comer.

ABUELA
Ahora mismo.

EXT. PIER - DAY

Boats come in.

MAYA
Late again.
`;

describe('translationWorkload', () => {
  it('counts dialogue and action into Spanish and leaves the Spanish speech out', () => {
    const w = translationWorkload(parseScript(SCRIPT), 'Spanish');
    // Spanish speech: "Ven a comer." (3) and the carried "Ahora mismo." (2).
    expect(w.alreadyInTarget).toBe(5);
    // Action 6 + 3 words, English dialogue "Still up." 2 and "Late again." 2.
    expect(w.toTranslate).toBe(13);
    expect(w.totalWords).toBe(18);
    expect(w.scenes.map((s) => s.scene)).toEqual([1, 2]);
  });

  it('counts the Spanish speech when the target is English, and the action not at all', () => {
    const w = translationWorkload(parseScript(SCRIPT), 'English');
    expect(w.toTranslate).toBe(5);
    expect(w.alreadyInTarget).toBe(4);
  });
});
