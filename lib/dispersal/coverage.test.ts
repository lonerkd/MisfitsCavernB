// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parseScript } from '../scriptos/parser';
import { suggestForProject } from '../breakdown/disperse';
import { EMPTY_MEMORY, type BreakdownCategory, type BreakdownElement } from '../breakdown/core';
import { proposeBoard } from '../studio/stripboard-proposal';
import { characterWeights } from '../characters/weight';
import { breakdownSuggestions, stripboardSuggestion, rankSuggestions } from '../brain/suggest';

// D-5: the dispersal audit, executable. One small script goes in; every
// surface the audit named must be able to feed from it with no hand
// carrying — the breakdown's offers, the board's proposal, the
// characters' weight, and the brain's suggestion lane over all three.
// If a future change strands one of them again, this file fails.

const SCRIPT = `INT. HARBOUR OFFICE - DAY

MARA VOSS studies the LETTER on her desk. Above her, a brass LANTERN swings in the draught.

MARA
We sail at dawn. Bring the letter, and do not be late.

TOMAS REED enters, coat dripping, and stares at the letter.

TOMAS
The crew is waiting on the pier, Mara.

INT. PIER - DAY

Crates line the pier. MARA walks the length of the boat, letter in hand.

MARA
Load the crates before the tide turns.

ELI FENN, a boy with a rope over one shoulder, watches her pass.

ELI
She never misses the tide. Never once.

EXT. PIER - NIGHT

Rain. The LANTERN at the pier's end gutters in the wind. TOMAS stands under it, alone.

TOMAS
She should have come by now. The storm is nearly on us.

INT. LIGHTHOUSE - NIGHT

The great LANTERN turns above the stairs. MARA climbs, the letter dry inside her coat.

MARA
Keep the light turning, whatever the storm does. That is the whole of the law up here.

ELI follows her up, carrying oil for the lamp.

ELI
I can keep it turning. I know how.

INT. HARBOUR OFFICE - DAY

Morning. MARA seals the LETTER with wax and hands it to TOMAS.

MARA
Take this to the mainland. If the boat goes down, the letter still gets there.

TOMAS
It will get there. I give you my word.

EXT. BOAT DECK - DAY

The boat pulls away. MARA stands at the rail, watching the harbour shrink behind her.

MARA
Whatever comes, we hold our course.
`;

const categories: BreakdownCategory[] = [
  { id: 'c-props', project_id: 'p1', key: 'props', label: 'Props', color: '#fff', position: 0, unit_cost: 0, created_at: '' },
];
const letter: BreakdownElement = {
  id: 'e-letter', project_id: 'p1', category_id: 'c-props', name: 'Letter', notes: null,
  status: 'needed', cost: null, assigned_to: null, created_by: null, created_at: '', updated_at: '',
};

const parsed = parseScript(SCRIPT);
const sceneLines = parsed.scenes.map((sc) => parsed.lines.slice(sc.startIndex, sc.endIndex + 1));

describe('dispersal coverage: one script feeds every surface', () => {
  it('the index reads the whole script', () => {
    expect(parsed.scenes).toHaveLength(6);
  });

  it('character weight: the lead leads, from cues alone', () => {
    const weights = characterWeights(parsed.scenes.map((sc, i) => ({
      sceneNumber: i + 1,
      lines: sceneLines[i].map((l) => ({ type: l.type, text: l.text })),
    })));
    expect(weights[0].name).toBe('MARA');
    expect(weights[0].scenes).toBe(5);
    expect(weights.find((w) => w.name === 'TOMAS')?.scenes).toBe(3);
    expect(weights.find((w) => w.name === 'ELI')?.scenes).toBe(2);
    expect(weights.every((w) => w.dialogue > 0)).toBe(true);
  });

  it('breakdown dispersal: the mentioned element and the detected one are both offered, for real scenes', () => {
    const offers = suggestForProject({
      scenes: parsed.scenes.map((sc, i) => ({
        id: sc.id,
        actionText: sceneLines[i].filter((l) => l.type === 'action').map((l) => l.text).join('\n'),
        characters: sc.characters,
      })),
      elements: [letter], categories, tags: [], dismissed: new Set(), memory: EMPTY_MEMORY,
    });
    const letterOffer = offers.find((o) => o.name === 'Letter');
    expect(letterOffer?.reason).toBe('mentioned');
    expect(letterOffer?.sceneIds.length).toBeGreaterThanOrEqual(3);
    const lantern = offers.find((o) => o.name === 'Lantern');
    expect(lantern?.reason).toBe('detected');
    const ids = new Set(parsed.scenes.map((s) => s.id));
    expect(offers.every((o) => o.sceneIds.every((id) => ids.has(id)))).toBe(true);
  });

  it('stripboard proposal: every scene placed exactly once, over more than one day', () => {
    const days = proposeBoard(parsed.scenes.map((sc, i) => ({
      id: sc.id,
      scene_number: i + 1,
      location: sc.location,
      time_of_day: sc.timeOfDay,
      est_duration: `${sc.eighths ?? 8}/8`,
      shoot_day: null,
    })), 16);
    expect(days.length).toBeGreaterThanOrEqual(2);
    const placed = days.flatMap((d) => d.sceneIds).sort();
    expect(placed).toEqual(parsed.scenes.map((s) => s.id).sort());
  });

  it('the brain lane ranks the whole-script offer first and honours dismissal', () => {
    const days = proposeBoard(parsed.scenes.map((sc, i) => ({
      id: sc.id, scene_number: i + 1, location: sc.location, time_of_day: sc.timeOfDay,
      est_duration: `${sc.eighths ?? 8}/8`, shoot_day: null,
    })), 16);
    const offers = suggestForProject({
      scenes: parsed.scenes.map((sc, i) => ({
        id: sc.id,
        actionText: sceneLines[i].filter((l) => l.type === 'action').map((l) => l.text).join('\n'),
        characters: sc.characters,
      })),
      elements: [letter], categories, tags: [], dismissed: new Set(), memory: EMPTY_MEMORY,
    });
    const board = stripboardSuggestion(days);
    expect(board).not.toBeNull();
    const lane = rankSuggestions([...breakdownSuggestions(offers), board!], {});
    expect(lane.length).toBeGreaterThanOrEqual(2);
    expect(lane[0].kind).toBe('stripboard');
    const afterDismiss = rankSuggestions(lane, { dismissed: new Set([board!.id]) });
    expect(afterDismiss.some((s) => s.kind === 'stripboard')).toBe(false);
    expect(afterDismiss.length).toBe(lane.length - 1);
  });
});
