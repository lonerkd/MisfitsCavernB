import { describe, expect, it } from 'vitest';
import { boardChanges, cardLine, fieldName, previousOf, readVersionData, thingChanges, thingFields, thingLinks, versionChanges, type BoardData, type ThingData } from './compare';

const track = (fields: ThingData['fields'], label = 'Night drive'): ThingData => ({ type: 'thing', kind: 'track', label, fields });
const board = (items: BoardData['items'], groups: BoardData['groups'] = [], label = 'Look'): BoardData => ({ type: 'board', label, items, groups, media_ids: [] });
const card = (id: string, extra: Partial<BoardData['items'][number]> = {}) => ({ id, x: 5, y: 5, w: 24, z: 0, ...extra });

describe('reading a kept snapshot', () => {
  it('reads a thing and a board, and nothing else', () => {
    expect(readVersionData({ type: 'thing', kind: 'track', label: 'A', fields: { key: 'A minor' } })).toEqual({ type: 'thing', kind: 'track', label: 'A', fields: { key: 'A minor' }, media: undefined });
    expect(readVersionData({ type: 'board', label: 'B', items: [], groups: [] })?.type).toBe('board');
    expect(readVersionData(null)).toBeNull();
    expect(readVersionData('text')).toBeNull();
    expect(readVersionData({ type: 'other' })).toBeNull();
  });

  it('names fields the way a person reads them, in a stable order', () => {
    expect(fieldName('time_of_day')).toBe('Time of day');
    expect(fieldName('bpm')).toBe('Bpm');
    expect(thingFields(track({ tempo: 92, key: 'A minor', tags: ['slow', 'warm'], live: true }))).toEqual([
      { key: 'key', name: 'Key', value: 'A minor' },
      { key: 'live', name: 'Live', value: 'Yes' },
      { key: 'tags', name: 'Tags', value: 'slow, warm' },
      { key: 'tempo', name: 'Tempo', value: '92' },
    ]);
  });
});

describe('what changed in a thing', () => {
  it('says each field that changed, was added or was taken out, and a new name', () => {
    expect(thingChanges(track({ key: 'A minor', tempo: 92, tags: ['slow'] }), track({ key: 'A minor', tempo: 96, mood: 'late' }, 'Night drive (mix)'))).toEqual([
      'Renamed from “Night drive” to “Night drive (mix)”',
      'Mood added: late',
      'Tags taken out (was slow)',
      'Tempo: 92 → 96',
    ]);
  });
  it('says nothing when nothing changed, and notices a new file', () => {
    expect(thingChanges(track({ key: 'A' }), track({ key: 'A' }))).toEqual([]);
    const a: ThingData = { type: 'thing', kind: 'media', label: 'Cut', media: { kind: 'video', storage_path: 'p/a/cut1.mp4' } };
    const b: ThingData = { ...a, media: { kind: 'video', storage_path: 'p/b/cut2.mp4' } };
    expect(thingChanges(a, b)).toEqual(['The file is a new one']);
  });
});

describe('what changed on a board', () => {
  it('says what was added, taken off, moved, resized, rewritten, framed and pinned', () => {
    const before = board([
      card('a', { note: 'Warm light' }),
      card('b', { entity: { id: 't', kind: 'track', label: 'Night drive' } }),
      card('c', { note: 'Gone soon' }),
    ], [{ id: 'g1', label: 'Mood', x: 0, y: 0, w: 50, h: 50 }]);
    const after = board([
      card('a', { note: 'Warmer light', x: 40, w: 30, group_id: 'g2', pins: [{ id: 'p', x: 1, y: 1, text: 'here' }] }),
      card('b', { entity: { id: 't', kind: 'track', label: 'Night drive' } }),
      card('d', { media: { id: 'm', kind: 'image', title: 'Harbour at dusk' } }),
    ], [{ id: 'g2', label: 'Light', x: 0, y: 0, w: 50, h: 50 }]);
    expect(boardChanges(before, after)).toEqual([
      'Added “Harbour at dusk”',
      'Took off “Gone soon”',
      '“Warmer light”: rewrote it, moved it, made it bigger, put it in a frame, added a pin',
      'New frame “Light”',
      'Took away the frame “Mood”',
    ]);
  });
  it('reads a card in a few words', () => {
    expect(cardLine(card('x', { entity: { id: 'c', kind: 'character', label: 'Mara' } }))).toBe('Character: Mara');
    expect(cardLine(card('x', { note: 'n'.repeat(80) })).length).toBe(58);
  });
});

describe('comparing any two versions', () => {
  it('uses the structure for a thing and a board, and the words for a script', () => {
    expect(versionChanges({ snapshot: '', snapshot_data: track({ tempo: 92 }) }, { snapshot: '', snapshot_data: track({ tempo: 96 }) })).toEqual(['Tempo: 92 → 96']);
    expect(versionChanges({ snapshot: 'INT. ROOM - DAY\n\nHello.', snapshot_data: null }, { snapshot: 'INT. ROOM - DAY\n\nHello.', snapshot_data: null })).toEqual([]);
    const script = versionChanges({ snapshot: 'INT. ROOM - DAY\n\nHello.', snapshot_data: null }, { snapshot: 'INT. ROOM - DAY\n\nHello.\n\nEXT. STREET - NIGHT\n\nRain.', snapshot_data: null });
    expect(script.length).toBeGreaterThan(0);
    expect(script[0]).toBe('A new scene');
  });
  it('finds the version just before, of the same thing only', () => {
    const list = [
      { id: '1', number: 1, key: 'thing:t' },
      { id: '2', number: 2, key: 'board:b' },
      { id: '3', number: 3, key: 'thing:t' },
      { id: '4', number: 4, key: 'thing:t' },
    ];
    expect(previousOf(list, list[3])?.id).toBe('3');
    expect(previousOf(list, list[0])).toBeNull();
    expect(previousOf(list, list[1])).toBeNull();
  });
});

describe('a thing’s kept links', () => {
  const linked = (links: NonNullable<ThingData['links']>): ThingData => ({ ...track({ key: 'A' }), links });
  it('reads only well-formed links, and a version with none as no links', () => {
    const raw = { type: 'thing', kind: 'track', label: 'A', links: [{ dir: 'to', kind: 'about', entity_kind: 'scene', label: 'Opening' }, { dir: 'sideways', kind: 'x' }, 'no'] };
    expect(readVersionData(raw)).toMatchObject({ links: [{ dir: 'to', kind: 'about', entity_kind: 'scene', label: 'Opening' }] });
    expect(readVersionData({ type: 'thing', kind: 'track', label: 'A' })).toMatchObject({ links: undefined });
  });
  it('says each link in words, naming a kind other than the plain one', () => {
    expect(thingLinks(linked([
      { dir: 'to', kind: 'about', entity_kind: 'scene', label: 'Opening' },
      { dir: 'from', kind: 'inspired_by', entity_kind: 'character', label: 'Mira' },
    ]))).toEqual(['Linked to Scene: Opening', 'Linked from Character: Mira (inspired by)']);
  });
  it('says which links were added and which were taken away', () => {
    const open = { dir: 'to' as const, kind: 'about', entity_kind: 'scene', label: 'Opening' };
    const mira = { dir: 'from' as const, kind: 'about', entity_kind: 'character', label: 'Mira' };
    expect(thingChanges(linked([open]), linked([open, mira]))).toEqual(['Linked from Character: Mira']);
    expect(thingChanges(linked([open, mira]), linked([mira]))).toEqual(['No longer linked to Scene: Opening']);
    expect(thingChanges(linked([open]), linked([open]))).toEqual([]);
    expect(thingChanges(track({ key: 'A' }), linked([open]))).toEqual(['Linked to Scene: Opening']);
  });
});
