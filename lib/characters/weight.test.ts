import { describe, it, expect } from 'vitest';
import { characterWeights, speakerKey, weightsByName, type WeightScene } from './weight';

// D-4: character weight from the parsed lines — presence, voice, span, share.
const scene = (n: number, lines: Array<[string, string]>): WeightScene => ({
  sceneNumber: n, lines: lines.map(([type, text]) => ({ type, text })),
});

describe('speakerKey', () => {
  it('cont’d and voice markers are the same person', () => {
    expect(speakerKey("IRIS (CONT'D)")).toBe('IRIS');
    expect(speakerKey('IRIS (V.O.)')).toBe('IRIS');
    expect(speakerKey('  Vincent ')).toBe('VINCENT');
  });
});

describe('characterWeights', () => {
  const script = [
    scene(1, [['character', 'IRIS'], ['dialogue', 'We start here.'], ['character', 'VINCENT'], ['dialogue', 'Do we?']]),
    scene(2, [['action', 'Rain. IRIS watches from the door.'], ['character', "IRIS (CONT'D)"], ['parenthetical', '(softly)'], ['dialogue', 'Still here.']]),
    scene(3, [['character', 'VINCENT'], ['dialogue', 'Alone at last.'], ['dialogue', 'Mostly.']]),
  ];
  it('presence, voice, span and share — presence ranks, voice breaks the tie', () => {
    const out = characterWeights(script);
    const iris = out.find((w) => w.name === 'IRIS')!;
    const vincent = out.find((w) => w.name === 'VINCENT')!;
    expect(iris).toMatchObject({ scenes: 2, dialogue: 2, firstScene: 1, lastScene: 2 });
    expect(iris.share).toBeCloseTo(2 / 3);
    expect(vincent).toMatchObject({ scenes: 2, dialogue: 3, firstScene: 1, lastScene: 3 });
    expect(out[0].name).toBe('VINCENT'); // tied on scenes; more lines wins
  });
  it('a name in the action is not a presence — only cues speak', () => {
    const out = characterWeights([scene(1, [['action', 'HENRI crosses, unseen.']])]);
    expect(out).toEqual([]);
  });
  it('dialogue after an action break belongs to nobody until the next cue', () => {
    const out = characterWeights([scene(1, [['character', 'IRIS'], ['action', 'She leaves.'], ['dialogue', 'Orphan line.']])]);
    expect(out[0]).toMatchObject({ name: 'IRIS', dialogue: 0 });
  });
  it('an empty script weighs nobody', () => {
    expect(characterWeights([])).toEqual([]);
  });
  it('weightsByName keys the same weights by their normalised names', () => {
    const byName = weightsByName([scene(1, [['character', 'IRIS'], ['dialogue', 'One.']])]);
    expect(byName.get('IRIS')).toMatchObject({ scenes: 1, dialogue: 1 });
    expect(byName.size).toBe(1);
  });
});
