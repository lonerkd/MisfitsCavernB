import { describe, expect, it } from 'vitest';
import { parseScript, type ParseContext } from './parser';
import { contextFromCastings, contextKey } from './context';

// B7 of the deep-brain plan: what the rest of the suite knows, as evidence for the reader.

const HEAD = 'INT. ROOM - DAY\n\n';
const read = (src: string, context?: ParseContext) => parseScript(src, 'screenplay', undefined, { context });
const types = (src: string, context?: ParseContext) => read(src, context).lines.filter((l) => l.type !== 'empty').map((l) => l.type);

describe('a known character is believed', () => {
  const LONG = 'THE OLD WOMAN WHO KEEPS THE LAMP AT NIGHT';

  it('a cue too long to look like a name is still a cue when the project has cast her', () => {
    const src = `${HEAD}${LONG}\nGood evening.\n`;
    expect(types(src)).toEqual(['slug', 'action', 'action']);
    expect(types(src, { characters: [LONG] })).toEqual(['slug', 'character', 'dialogue']);
    expect(read(src, { characters: [LONG] }).scenes[0].characters).toEqual([LONG]);
  });

  it('names are matched however they are written', () => {
    expect(types(`${HEAD}${LONG}\nGood evening.\n`, { characters: [`  ${LONG.toLowerCase()} `] })).toEqual(['slug', 'character', 'dialogue']);
  });

  it('knowing a name changes nothing about lines that are not that name', () => {
    const src = `${HEAD}MAYA\nHi.\n\nTHE DOOR EXPLODES.\nMaya ducks.\n`;
    expect(types(src, { characters: ['MAYA'] })).toEqual(types(src));
  });
});

describe('a rejected name is never a cue', () => {
  const SRC = `${HEAD}KESTREL\nMaya waits.\n`;

  it('the Fountain rule says a caps line over prose is a cue; a person can say otherwise', () => {
    expect(types(SRC)).toEqual(['slug', 'character', 'dialogue']);
    expect(types(SRC, { rejectedNames: ['KESTREL'] })).toEqual(['slug', 'action', 'action']);
    expect(read(SRC, { rejectedNames: ['KESTREL'] }).scenes[0].characters).toEqual([]);
  });

  it('a rejection beats knowing the name', () => {
    expect(types(SRC, { characters: ['KESTREL'], rejectedNames: ['KESTREL'] })).toEqual(['slug', 'action', 'action']);
  });

  it('it is not counted as a speaker anywhere in the script', () => {
    const src = `${HEAD}KESTREL\nMaya waits.\n\nMAYA\nHello.\n\nKESTREL\nAgain.\n`;
    const r = read(src, { rejectedNames: ['KESTREL'] });
    expect(r.characters.map((c) => c.name)).toEqual(['MAYA']);
  });
});

describe('the old line-by-line read honours the same context', () => {
  it('a known name raises a cue, a rejected one is not counted', () => {
    const SRC = `${HEAD}KESTREL\nMaya waits.\n`;
    const old = (context?: ParseContext) => parseScript(SRC, 'screenplay', undefined, { decoder: false, context }).characters.map((c) => c.name);
    expect(old()).toContain('KESTREL');
    expect(old({ rejectedNames: ['KESTREL'] })).not.toContain('KESTREL');
  });
});

describe('contextFromCastings', () => {
  it('collects the cast, upper-cased and without repeats, and passes rejections along', () => {
    expect(contextFromCastings([{ character_name: 'maya' }, { character_name: 'MAYA ' }, { character_name: 'Leo' }, { character_name: '  ' }], ['kestrel']))
      .toEqual({ characters: ['MAYA', 'LEO'], rejectedNames: ['KESTREL'] });
  });

  it('keys a context so a change can be noticed, and an empty one is stable', () => {
    expect(contextKey(undefined)).toBe('');
    expect(contextKey(contextFromCastings([{ character_name: 'MAYA' }]))).not.toBe(contextKey(contextFromCastings([{ character_name: 'LEO' }])));
    expect(contextKey(contextFromCastings([]))).toBe(contextKey(contextFromCastings([])));
  });

  it('an empty context changes nothing', () => {
    const src = `${HEAD}MAYA\nSTOP RIGHT THERE!\n\nTHE DOOR EXPLODES.\nMaya ducks.\n`;
    expect(types(src, contextFromCastings([]))).toEqual(types(src));
  });
});

describe('what the context must not do', () => {
  it('never changes where scenes begin', () => {
    const src = 'INT. ROOM - DAY\n\nMAYA\nHi.\n\nTHE LIGHTHOUSE - NIGHT\n\nBoats.\n\nEXT. PIER - DAY\n\nText.\n';
    const plain = read(src).scenes.map((s) => s.heading);
    const withContext = read(src, { characters: ['MAYA', 'THE LIGHTHOUSE'], rejectedNames: ['PIER'] }).scenes.map((s) => s.heading);
    expect(withContext).toEqual(plain);
  });
});

describe('a stage word is never a speaker', () => {
  it('a caps line like DARKNESS or SILENCE over prose is action, not a cue', () => {
    for (const word of ['DARKNESS', 'SILENCE', 'BLACK.', 'DARKNESS:']) {
      const r = read(`${HEAD}${word}\nRain on the glass.\n\nMAYA\nHello.\n`);
      expect(r.lines.find((l) => l.text === word)?.type).not.toBe('character');
      expect(r.characters.map((c) => c.name)).toEqual(['MAYA']);
    }
  });

  it('a previous draft that read it as a cue does not bring it back', () => {
    const previousDraft = { lines: [{ text: 'DARKNESS', type: 'character' as const }] };
    const r = read(`${HEAD}DARKNESS\nRain on the glass.\n\nMAYA\nHello.\n`, { previousDraft });
    expect(r.characters.map((c) => c.name)).toEqual(['MAYA']);
  });

  it('a person who casts it, or gives it a voice-over, still gets a speaker', () => {
    expect(types(`${HEAD}DARKNESS\nYou came back.\n`, { characters: ['DARKNESS'] })).toEqual(['slug', 'character', 'dialogue']);
    expect(types(`${HEAD}DARKNESS (V.O.)\nYou came back.\n`)).toEqual(['slug', 'character', 'dialogue']);
  });
});
