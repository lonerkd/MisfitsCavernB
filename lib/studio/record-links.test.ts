import { describe, expect, it } from 'vitest';
import { budgetLinesForScene, castingCallsByCharacter, characterName, linkedName, matchOption, recordsByScene, recordsByTarget, recordTotal, sceneChip, sceneLabelFor, sceneOption, scenesWithoutCharacter, shootDayLabel, shootDayOn, type LinkableScene, type LinkOption } from './record-links';

const sc = (id: string, n: number, heading: string | null = null, title = ''): LinkableScene => ({ id, scene_number: n, heading, title });
const scenes = new Map([sc('a', 12, 'INT. KITCHEN - DAY'), sc('b', 14, null, 'GARDEN'), sc('c', 3)].map((s) => [s.id, s]));

describe('record links', () => {
  it('names a scene for a picker by its number and heading, else its title, else its number', () => {
    expect(sceneOption(scenes.get('a')!)).toBe('12 · INT. KITCHEN - DAY');
    expect(sceneOption(scenes.get('b')!)).toBe('14 · GARDEN');
    expect(sceneOption(scenes.get('c')!)).toBe('3');
  });

  it('the label of linked scenes is their numbers in the order linked; unknown ids add nothing', () => {
    expect(sceneLabelFor(['b', 'a', 'zzz'], scenes)).toBe('14, 12');
    expect(sceneLabelFor([], scenes)).toBe('');
  });

  it('a chip shows the linked scenes, and falls back to the typed label when no link resolves', () => {
    expect(sceneChip({ scene_ids: ['a'], scene: 'old text' }, scenes)).toBe('12');
    expect(sceneChip({ scene_ids: ['gone'], scene: '12 (deleted)' }, scenes)).toBe('12 (deleted)');
    expect(sceneChip({ scenes: ' 1, 4 ' }, scenes)).toBe('1, 4');
    expect(sceneChip({}, scenes)).toBe('');
  });

  it('a character is the linked one’s current name (a rename shows), else the typed label', () => {
    const chars = new Map([['c1', { name: 'MAYA' }]]);
    expect(characterName({ character_id: 'c1', character: 'maya (old spelling)' }, chars)).toBe('MAYA');
    expect(characterName({ character_id: 'gone', character: 'Maya' }, chars)).toBe('Maya');
    expect(characterName({ character: ' Lead actress ' }, chars)).toBe('Lead actress');
  });

  it('counts, for each scene, the records linked to it by tool, in a fixed order', () => {
    const by = recordsByScene([
      { kind: 'makeup', scene_ids: ['a'] }, { kind: 'cameraReports', scene_ids: ['a', 'b'] }, { kind: 'cameraReports', scene_ids: ['a'] }, { kind: 'costumes', scene_ids: [] },
    ]);
    expect(by.get('a')).toEqual([{ kind: 'cameraReports', label: 'Camera reports', count: 2 }, { kind: 'makeup', label: 'Makeup', count: 1 }]);
    expect(by.get('b')).toEqual([{ kind: 'cameraReports', label: 'Camera reports', count: 1 }]);
    expect(by.has('c')).toBe(false);
    expect(recordTotal(by.get('a'))).toBe(3);
    expect(recordTotal(undefined)).toBe(0);
  });

  describe('a look for a scene the character is not in', () => {
    const chars = new Map([['c1', { name: 'Maya' }]]);
    const cast: Record<string, string[]> = { a: ['MAYA', 'ELI'], b: ['ELI'], c: [] };
    const castOf = (id: string) => cast[id] ?? [];
    it('names the linked scenes whose cast leaves the character out', () => {
      // Scene 12 has Maya; scene 14 (b) does not.
      expect(scenesWithoutCharacter({ scene_ids: ['a'], character_id: 'c1' }, scenes, chars, castOf)).toEqual([]);
      expect(scenesWithoutCharacter({ scene_ids: ['a', 'b'], character_id: 'c1' }, scenes, chars, castOf)).toEqual([14]);
    });
    it('judges nothing without a linked character, an unknown scene, or a scene whose cast is not known yet', () => {
      expect(scenesWithoutCharacter({ scene_ids: ['b'] }, scenes, chars, castOf)).toEqual([]);
      expect(scenesWithoutCharacter({ scene_ids: ['zzz'], character_id: 'c1' }, scenes, chars, castOf)).toEqual([]);
      expect(scenesWithoutCharacter({ scene_ids: ['c'], character_id: 'c1' }, scenes, chars, castOf)).toEqual([]);
      expect(scenesWithoutCharacter({ scene_ids: ['a'], character_id: 'gone' }, scenes, chars, castOf)).toEqual([]);
    });
  });
});

describe('links to places, people, days, vendors and budget lines', () => {
  const places: LinkOption[] = [{ id: 'p1', label: 'Warehouse' }, { id: 'p2', label: 'Diner' }, { id: 'p3', label: 'diner ' }];
  const byId = new Map(places.map((o) => [o.id, o]));

  it('shows the linked row by its current name, and the typed text when the link is gone or never set', () => {
    expect(linkedName('p1', 'old name', byId)).toBe('Warehouse');
    expect(linkedName('gone', ' Typed place ', byId)).toBe('Typed place');
    expect(linkedName(null, 'Rental house', byId)).toBe('Rental house');
    expect(linkedName(undefined, 42, byId)).toBe('');
  });

  it('links typed text to the one option it names, ignoring case and spacing, and never guesses between two', () => {
    expect(matchOption('  warehouse ', places)?.id).toBe('p1');
    expect(matchOption('DINER', places)).toBeNull(); // two options say "diner"
    expect(matchOption('Bowling alley', places)).toBeNull();
    expect(matchOption('   ', places)).toBeNull();
  });

  it('names a shoot day by number, with its date when set', () => {
    expect(shootDayLabel({ day_number: 3, shoot_date: '2027-01-10' })).toBe('Day 3 · Jan 10');
    expect(shootDayLabel({ day_number: 4, shoot_date: null })).toBe('Day 4');
  });

  it('finds the shoot day a date falls on only when exactly one day has it', () => {
    const days = [{ id: 'd1', shoot_date: '2027-01-10' }, { id: 'd2', shoot_date: '2027-01-11' }, { id: 'd3', shoot_date: '2027-01-11' }, { id: 'd4', shoot_date: null }];
    expect(shootDayOn('2027-01-10', days)).toBe('d1');
    expect(shootDayOn('2027-01-11', days)).toBeNull();
    expect(shootDayOn('2027-01-12', days)).toBeNull();
    expect(shootDayOn('Jan 10', days)).toBeNull();
  });

  it('counts the records that name each row, by tool, in a fixed order', () => {
    const rows = [
      { kind: 'permits', location_id: 'p1' }, { kind: 'safety', location_id: 'p1' }, { kind: 'permits', location_id: 'p1' },
      { kind: 'scouts', location_id: 'p2' }, { kind: 'rehearsals', location_id: null },
    ];
    const by = recordsByTarget(rows, 'location_id');
    expect(by.get('p1')).toEqual([{ kind: 'safety', label: 'Safety', count: 1 }, { kind: 'permits', label: 'Permits', count: 2 }]);
    expect(by.get('p2')).toEqual([{ kind: 'scouts', label: 'Scouts', count: 1 }]);
    expect(by.size).toBe(2);
  });
});

describe('castingCallsByCharacter', () => {
  it('groups the open calls by the character each is for, in the order read, and leaves out a call for no one', () => {
    const by = castingCallsByCharacter([
      { id: 'j1', title: 'MAYA lead', character_id: 'c1' }, { id: 'j2', title: 'Crew', character_id: null }, { id: 'j3', title: 'MAYA double', character_id: 'c1' },
      { id: 'j4', title: 'JONAH', character_id: 'c2' },
    ]);
    expect(by.get('c1')?.map((j) => j.id)).toEqual(['j1', 'j3']);
    expect(by.get('c2')).toEqual([{ id: 'j4', title: 'JONAH' }]);
    expect(by.size).toBe(2);
  });
});

describe('budgetLinesForScene', () => {
  const scene = { id: 's12', scene_number: 12, scene_label: null };
  it('counts the lines that link the scene by id, and reads the text only of lines that link no scene', () => {
    expect(budgetLinesForScene([
      { scene_id: 's12', description: 'Crane', category: 'Grip' },
      { scene_id: null, description: 'Rain for scene 12', category: 'SFX' },
      { scene_id: 's3', description: 'Scene 12 leftover text', category: 'Props' },
      { description: 'Nothing here', category: 'Catering' },
    ], scene)).toBe(2);
  });
  it('reads a locked label, not the number, when the scene carries one', () => {
    expect(budgetLinesForScene([{ scene_id: null, description: 'Scene 12A cars', category: 'Picture cars' }], { id: 'x', scene_number: 14, scene_label: '12A' })).toBe(1);
  });
});
