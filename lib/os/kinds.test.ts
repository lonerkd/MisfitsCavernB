import { describe, it, expect } from 'vitest';
import { kindsText, parseKindsText, withField, withoutField, BUILT_IN_KINDS, cleanFields, fieldKeyOf, kindDefOf, kindsFor, packKinds, SPARK, packOf, slugOfKind, toCustomKinds, toFields, unitCoverage } from './kinds';

describe('packs', () => {
  it('a podcast has episodes and guests; every project has ideas', () => {
    expect(packKinds('Podcast').map((k) => k.kind)).toEqual(['episode', 'guest', 'idea', 'meeting']);
    expect(packKinds('Feature').map((k) => k.kind)).toEqual(['idea', 'meeting']);
    expect(packOf('  documentary ')).toBe('documentary');
    expect(packOf(null)).toBe('free');
  });
  it('no pack names a built-in kind, and every kind is a valid slug', () => {
    for (const f of ['Podcast', 'Documentary', 'Feature']) {
      for (const k of packKinds(f)) {
        expect(BUILT_IN_KINDS.has(k.kind)).toBe(false);
        expect(slugOfKind(k.kind)).toBe(k.kind);
      }
    }
  });
});

describe('companion packs', () => {
  it('a feature with a companion podcast also has episodes and guests, once', () => {
    expect(packKinds('Feature', ['Podcast']).map((k) => k.kind)).toEqual(['episode', 'guest', 'idea', 'meeting']);
    expect(packKinds('Podcast', ['Podcast', 'Documentary']).map((k) => k.kind)).toEqual(['episode', 'guest', 'interview', 'source', 'idea', 'meeting']);
    expect(kindsFor('Feature', undefined, ['Podcast']).map((k) => k.kind)).toEqual(['episode', 'guest', 'idea', 'meeting']);
  });
});

describe('kind names', () => {
  it('makes a slug from words, and refuses a built-in name or nothing', () => {
    expect(slugOfKind('Game Level')).toBe('game_level');
    expect(slugOfKind('  Recipes!  ')).toBe('recipes');
    expect(slugOfKind('Scene')).toBeNull();
    expect(slugOfKind('note')).toBeNull();
    expect(slugOfKind('!!')).toBeNull();
    expect(slugOfKind('9 lives')).toBeNull();
  });
  it('reads the owner’s kinds defensively and lets them replace a pack kind', () => {
    const own = toCustomKinds([
      { kind: 'level', label: 'Level', fields: [{ key: 'bpm', label: 'BPM', type: 'number' }, { key: 'x', label: 'X', type: 'select' }, { key: 'Bad Key', label: 'Bad', type: 'text' }] },
      { kind: 'scene', label: 'Scene' },
      { kind: 'level', label: 'Again' },
      'junk',
      { kind: 'guest', label: 'VIP' },
    ]);
    expect(own.map((k) => k.kind)).toEqual(['level', 'guest']);
    expect(own[0].plural).toBe('Levels');
    expect(own[0].fields.map((f) => f.key)).toEqual(['bpm']);
    const all = kindsFor('Podcast', own);
    expect(all.map((k) => k.kind)).toEqual(['episode', 'idea', 'meeting', 'level', 'guest']);
    expect(all.find((k) => k.kind === 'guest')?.label).toBe('VIP');
    expect(toCustomKinds(undefined)).toEqual([]);
  });
  it('still names a kind nobody defines', () => {
    expect(kindDefOf([], 'game_level')).toMatchObject({ kind: 'game_level', label: 'Game level', fields: [] });
  });
});

describe('fields', () => {
  const guest = packKinds('Podcast').find((k) => k.kind === 'guest')!;
  const episode = packKinds('Podcast').find((k) => k.kind === 'episode')!;
  it('keeps only strings, finite numbers and booleans from storage', () => {
    expect(toFields({ a: 'x', b: 2, c: true, d: null, e: { z: 1 }, f: NaN, 'Bad Key': 'no' })).toEqual({ a: 'x', b: 2, c: true });
    expect(toFields([1])).toEqual({});
    expect(toFields('x')).toEqual({});
  });
  it('types a declared field and drops empty ones', () => {
    expect(cleanFields(episode, { number: '12', status: 'Booked', air_date: '', notes: undefined })).toEqual({ fields: { number: 12, status: 'Booked' } });
    expect(cleanFields(episode, { number: 'twelve' })).toEqual({ error: 'Number needs a number.' });
    expect(cleanFields(episode, { status: 'Whenever' })).toHaveProperty('error');
    expect(cleanFields(episode, { air_date: 'tomorrow' })).toEqual({ error: 'Air date needs a date.' });
  });
  it('keeps a field nobody declared, as it was typed', () => {
    expect(cleanFields(guest, { pronouns: 'they/them', status: 'Pitched' })).toEqual({ fields: { pronouns: 'they/them', status: 'Pitched' } });
    expect(cleanFields(null, { anything: 'goes' })).toEqual({ fields: { anything: 'goes' } });
    expect(cleanFields(null, { 'Not A Key': 'x' })).toHaveProperty('error');
  });
  it('makes a field key from words', () => {
    expect(fieldKeyOf('Home town')).toBe('home_town');
    expect(fieldKeyOf('???')).toBeNull();
  });
});

describe('declaring fields on the owner’s own kinds', () => {
  const own = toCustomKinds([{ kind: 'level', label: 'Level', fields: [] }]);
  it('adds a typed field and keeps the others', () => {
    const r = withField(own, 'level', { name: 'Par time', type: 'number' });
    expect('kinds' in r && r.kinds[0].fields).toEqual([{ key: 'par_time', label: 'Par time', type: 'number' }]);
    const again = 'kinds' in r ? withField(r.kinds, 'level', { name: 'Par Time', type: 'text' }) : r;
    expect(again).toEqual({ error: 'It already has that field.' });
  });
  it('a pick-one field needs options, and only own kinds take fields', () => {
    expect(withField(own, 'level', { name: 'Mood', type: 'select' })).toEqual({ error: 'A pick-one field needs at least one option.' });
    const r = withField(own, 'level', { name: 'Mood', type: 'select', options: ['Calm', ' ', 'Tense'] });
    expect('kinds' in r && r.kinds[0].fields[0].options).toEqual(['Calm', 'Tense']);
    expect(withField(own, 'guest', { name: 'x', type: 'text' })).toHaveProperty('error');
    expect(withField(own, 'level', { name: '???', type: 'text' })).toHaveProperty('error');
  });
  it('removes a declared field', () => {
    const r = withField(own, 'level', { name: 'Par time', type: 'number' });
    expect('kinds' in r && withoutField(r.kinds, 'level', 'par_time')[0].fields).toEqual([]);
  });
});

describe('kinds from a format’s own row and typed as lines', () => {
  it('a format with kinds in its row uses them instead of the built-in pack, and the free kinds stay', () => {
    const level = { kind: 'level', label: 'Level', plural: 'Levels', fields: [] };
    const k = kindsFor('Game', [], [], { game: [level] });
    expect(k.map((x) => x.kind)).toEqual(['level', 'idea', 'meeting']);
    expect(kindsFor('Podcast', [], [], { podcast: [level] }).map((x) => x.kind)).toEqual(['level', 'idea', 'meeting']);
    expect(kindsFor('Podcast', [], [], {}).map((x) => x.kind)).toEqual(['episode', 'guest', 'idea', 'meeting']);
  });

  it('kinds read from lines and written back the same', () => {
    const text = 'Level/Stages: Par time (number), Boss (check), Mood (Calm | Tense), Notes (longtext), Name\nGuest: Who';
    const r = parseKindsText(text);
    if (!('kinds' in r)) throw new Error(r.error);
    expect(r.kinds[0]).toMatchObject({ kind: 'level', label: 'Level', plural: 'Stages' });
    expect(r.kinds[0].fields.map((f) => [f.key, f.type])).toEqual([['par_time', 'number'], ['boss', 'check'], ['mood', 'select'], ['notes', 'longtext'], ['name', 'text']]);
    expect(r.kinds[0].fields[2].options).toEqual(['Calm', 'Tense']);
    expect(parseKindsText(kindsText(r.kinds))).toEqual(r);
  });

  it('says what is wrong with a line', () => {
    expect(parseKindsText('Scene: x')).toHaveProperty('error');
    expect(parseKindsText('Level: A, A')).toHaveProperty('error');
    expect(parseKindsText('Level: Mood ()')).toHaveProperty('error');
    expect(parseKindsText('')).toEqual({ kinds: [] });
  });
});

describe('the game pack', () => {
  it('a video game keeps levels, quests and mechanics, and a podcast with a game companion has both', () => {
    expect(packOf('Video Game')).toBe('game');
    expect(packKinds('Video Game').map((k) => k.kind)).toEqual(['level', 'quest', 'mechanic', 'npc', 'idea', 'meeting']);
    expect(packKinds('Podcast', ['Video Game']).map((k) => k.kind)).toEqual(['episode', 'guest', 'level', 'quest', 'mechanic', 'npc', 'idea', 'meeting']);
  });
});

describe('per-unit questions', () => {
  const def = { kind: 'episode', label: 'Episode', plural: 'Episodes', fields: [
    { key: 'status', label: 'Status', type: 'select' as const, options: ['Idea', 'Recorded'] },
    { key: 'air_date', label: 'Air date', type: 'date' as const },
    { key: 'live', label: 'Live', type: 'check' as const },
    { key: 'notes', label: 'Notes', type: 'longtext' as const },
  ] };
  it('counts each declared question per unit and names what a unit still lacks', () => {
    const c = unitCoverage(def, [
      { id: 'a', fields: { status: 'Recorded', air_date: '2026-01-01' } },
      { id: 'b', fields: { status: 'Idea' } },
      { id: 'c', fields: { status: '  ' } },
    ]);
    expect(c.fields.map((f) => [f.key, f.answered, f.total])).toEqual([['status', 2, 3], ['air_date', 1, 3]]);
    expect(c.missing).toEqual({ a: [], b: ['Air date'], c: ['Status', 'Air date'] });
    expect(c.complete).toBe(1);
  });
  it('has nothing to ask of a kind without questions, or of no units', () => {
    expect(unitCoverage({ ...def, fields: [] }, [{ id: 'a', fields: {} }]).complete).toBe(1);
    expect(unitCoverage(def, []).fields.every((f) => f.total === 0)).toBe(true);
  });
});

describe('who answers a kind', () => {
  it('reads departments after the name and writes them back', () => {
    const r = parseKindsText('Guest [production, Direction]: Who');
    if (!('kinds' in r)) throw new Error(r.error);
    expect(r.kinds[0]).toMatchObject({ kind: 'guest', label: 'Guest', departments: ['production', 'direction'] });
    expect(parseKindsText(kindsText(r.kinds))).toEqual(r);
    expect(toCustomKinds(r.kinds)).toEqual(r.kinds);
  });
  it('refuses a department the suite does not have, and drops one in stored data', () => {
    expect(parseKindsText('Guest [catering]: Who')).toHaveProperty('error');
    expect(toCustomKinds([{ kind: 'guest', label: 'Guest', fields: [], departments: ['catering'] }])[0]).not.toHaveProperty('departments');
  });
});

describe('the spark kind and tiers (3.88 slice 5)', () => {
  it('knows the spark kind, though no pack and nothing free offers it', () => {
    expect(kindDefOf([], 'spark')).toBe(SPARK);
    expect(SPARK.tier).toBe('spark');
    expect(kindsFor('Feature', []).some((k) => k.kind === 'spark')).toBe(false);
    expect(kindsFor(null, []).some((k) => k.kind === 'spark')).toBe(false);
  });
  it('keeps a stored tier, but never lets an owner’s kind claim the spark tier', () => {
    expect(toCustomKinds([{ kind: 'beat', label: 'Beat', tier: 'craft' }])[0].tier).toBe('craft');
    expect(toCustomKinds([{ kind: 'beat', label: 'Beat', tier: 'spark' }])[0].tier).toBeUndefined();
    expect(toCustomKinds([{ kind: 'beat', label: 'Beat', tier: 'nope' }])[0].tier).toBeUndefined();
  });
});
