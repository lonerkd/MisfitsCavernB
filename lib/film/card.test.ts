import { describe, it, expect } from 'vitest';
import { attachCandidates, cardOf, type CardInput, type CardScene } from './card';
import type { Entity, Link } from './links';
import { kindsFor } from '@/lib/os/kinds';

const scene = (id: string, n: number, over: Partial<CardScene> = {}): CardScene => ({
  id, scene_number: n, heading: `INT. ROOM ${n} - DAY`, title: `Scene ${n}`, time_of_day: 'DAY',
  location: null, location_id: null, shoot_day: null, shoot_day_id: null, ...over,
});
const ent = (id: string, kind: Entity['kind'], label: string): Entity => ({ id, project_id: 'p', kind, label });
const link = (from: string, to: string): Link => ({ id: `${from}-${to}`, project_id: 'p', from_entity: from, to_entity: to, kind: 'about', created_by: null, created_at: '' });

const input = (over: Partial<CardInput> = {}): CardInput => ({
  entities: [ent('s1', 'scene', '1. INT. ROOM 1 - DAY'), ent('s2', 'scene', '2. INT. ROOM 2 - DAY'), ent('c1', 'character', 'MAYA'), ent('l1', 'location', 'CAVE'), ent('d1', 'shoot_day', 'Day 1'), ent('t1', 'task', 'Lock the cave'), ent('m1', 'media', 'Lantern ref')],
  links: [],
  scenes: [scene('s1', 1, { location_id: 'l1', shoot_day_id: 'd1', shoot_day: 1 }), scene('s2', 2, { location: 'cave', shoot_day: 1 })],
  characters: [{ id: 'c1', name: 'MAYA' }],
  places: [{ id: 'l1', name: 'CAVE' }],
  days: [{ id: 'd1', day_number: 1, shoot_date: '2026-11-02' }],
  castOf: () => [],
  sceneCharacters: [{ scene_id: 's1', character_id: 'c1' }],
  ...over,
});

describe('a scene card’s records', () => {
  it('lists the role-tool records linked to the scene, by tool, as a fact', () => {
    const by = new Map([['s1', [{ label: 'Camera reports', count: 2 }, { label: 'Makeup', count: 1 }]]]);
    const card = cardOf('s1', input({ recordsByScene: by }))!;
    expect(card.facts.find((f) => f.label === 'Records')?.value).toBe('2 camera reports, 1 makeup');
  });

  it('says nothing about records when none is linked, or when the card has no records to read', () => {
    expect(cardOf('s1', input({ recordsByScene: new Map() }))!.facts.some((f) => f.label === 'Records')).toBe(false);
    expect(cardOf('s1', input())!.facts.some((f) => f.label === 'Records')).toBe(false);
    expect(cardOf('s2', input({ recordsByScene: new Map([['s1', [{ label: 'Makeup', count: 1 }]]]) }))!.facts.some((f) => f.label === 'Records')).toBe(false);
  });
});

describe('cardOf', () => {
  it('is null for something that is not an entity', () => {
    expect(cardOf('nope', input())).toBeNull();
  });

  it('a scene shows its characters, its place and its day from the graph', () => {
    const card = cardOf('s1', input())!;
    expect(card.title).toBe('1. INT. ROOM 1 - DAY');
    expect(card.connected.map((g) => [g.title, g.items.map((i) => i.label)])).toEqual([
      ['Characters', ['MAYA']], ['Location', ['CAVE']], ['Shoots on', ['Day 1']],
    ]);
  });

  it('a scene falls back to the place by name and the day by number, and says when it is not scheduled', () => {
    const card = cardOf('s2', input())!;
    expect(card.connected.find((g) => g.title === 'Location')?.items[0].id).toBe('l1');
    expect(card.connected.find((g) => g.title === 'Shoots on')?.items[0].id).toBe('d1');
    const loose = cardOf('s2', input({ scenes: [scene('s2', 2)] }))!;
    expect(loose.facts).toContainEqual({ label: 'Schedule', value: 'Not scheduled yet' });
  });

  it('a character lists its scenes in order; a location and a day list theirs', () => {
    const many = input({ sceneCharacters: [{ scene_id: 's2', character_id: 'c1' }, { scene_id: 's1', character_id: 'c1' }] });
    expect(cardOf('c1', many)!.connected[0].items.map((i) => i.id)).toEqual(['s1', 's2']);
    expect(cardOf('l1', input())!.connected[0].items.map((i) => i.id)).toEqual(['s1', 's2']);
    const day = cardOf('d1', input())!;
    expect(day.facts[0]).toEqual({ label: 'Date', value: '2026-11-02' });
    expect(day.connected[0].items.map((i) => i.id)).toEqual(['s1', 's2']);
  });

  it('attached things are grouped by kind and found from either end of the link', () => {
    const linked = input({ links: [link('t1', 's1'), link('s1', 'm1')] });
    const card = cardOf('s1', linked)!;
    expect(card.attached.map((g) => [g.title, g.items.map((i) => i.label)])).toEqual([['Tasks', ['Lock the cave']], ['Media', ['Lantern ref']]]);
    expect(cardOf('t1', linked)!.attached[0].items[0].id).toBe('s1');
  });

  it('a link to something that is gone is not shown', () => {
    expect(cardOf('s1', input({ links: [link('s1', 'ghost')] }))!.attached).toEqual([]);
  });
});

describe('attachCandidates', () => {
  const e = (id: string, kind: Entity['kind'], label: string): Entity => ({ id, project_id: 'p', kind, label });
  const all = [e('s1', 'scene', 'Kitchen'), e('s2', 'scene', 'Roof'), e('t1', 'task', 'Book the van'), e('d1', 'document', 'Permit'), e('m1', 'media', 'Moodboard'), e('c1', 'character', 'Mara')];
  const link = (from: string, to: string): Link => ({ id: `${from}-${to}`, project_id: 'p', from_entity: from, to_entity: to, kind: 'about', created_by: null, created_at: '' });

  it('offers tasks, documents and media first, never itself, never what is already linked', () => {
    const got = attachCandidates('s1', all, [link('s1', 't1')], '');
    expect(got.map((x) => x.id)).toEqual(['d1', 'm1']);
  });

  it('does not offer graph things to graph things (the graph joins those)', () => {
    expect(attachCandidates('s1', all, [], '').map((x) => x.kind)).not.toContain('scene');
    expect(attachCandidates('s1', all, [], '').map((x) => x.kind)).not.toContain('character');
  });

  it('a task card can be attached to a scene', () => {
    expect(attachCandidates('t1', all, [], '').map((x) => x.id)).toEqual(expect.arrayContaining(['s1', 's2', 'c1']));
  });

  it('filters by the typed text, ignoring case and spaces at the ends', () => {
    expect(attachCandidates('s1', all, [], '  MOOD ').map((x) => x.id)).toEqual(['m1']);
  });

  it('caps the list and answers nothing for an unknown entity', () => {
    const many = [e('s1', 'scene', 'A'), ...Array.from({ length: 20 }, (_, i) => e(`t${i}`, 'task', `T${String(i).padStart(2, '0')}`))];
    expect(attachCandidates('s1', many, [], '', 5)).toHaveLength(5);
    expect(attachCandidates('nope', all, [], '')).toEqual([]);
  });

  it('a link in either direction counts as linked', () => {
    expect(attachCandidates('s1', all, [link('m1', 's1')], '').map((x) => x.id)).toEqual(['t1', 'd1']);
  });
});

describe('an open-kind item', () => {
  it('shows its fields as facts, declared ones first, and what is attached to it', () => {
    const item = { id: 'e1', project_id: 'p', kind: 'episode', label: 'Pilot', fields: { notes: 'cold open', number: 1, guestish: 'maybe' }, sort_order: 0, created_by: null, updated_at: '' };
    const guest = { id: 'g1', project_id: 'p', kind: 'guest', label: 'Ada', fields: {}, sort_order: 0, created_by: null, updated_at: '' };
    const card = cardOf('e1', {
      entities: [{ id: 'e1', project_id: 'p', kind: 'episode', label: 'Pilot' }, { id: 'g1', project_id: 'p', kind: 'guest', label: 'Ada' }],
      links: [{ id: 'l1', project_id: 'p', from_entity: 'e1', to_entity: 'g1', kind: 'about', created_by: null, created_at: '' }],
      scenes: [], characters: [], places: [], days: [], castOf: () => [], sceneCharacters: [],
      items: [item, guest], kinds: kindsFor('Podcast', undefined),
    });
    expect(card?.title).toBe('Pilot');
    expect(card?.facts).toEqual([{ label: 'Number', value: '1' }, { label: 'Notes', value: 'cold open' }, { label: 'Guestish', value: 'maybe' }]);
    expect(card?.attached).toEqual([{ title: 'Guests', items: [{ id: 'g1', label: 'Ada', kind: 'guest', linkId: 'l1' }] }]);
  });
});

describe('a rundown section’s minutes', () => {
  const rundown = input({
    entities: [ent('s1', 'scene', '1. 0:00 - Cold open'), ent('s2', 'scene', '2. 1:30 - Sponsor'), ent('s3', 'scene', '3. 6:30 - Interview')],
    scenes: [scene('s1', 1, { heading: '0:00 - Cold open' }), scene('s2', 2, { heading: '1:30 - Sponsor' }), scene('s3', 3, { heading: '6:30 - Interview' })],
  });
  it('read off the heading: where it starts and how long until the next timed section', () => {
    const facts = (id: string) => Object.fromEntries(cardOf(id, rundown)!.facts.map((f) => [f.label, f.value]));
    expect(facts('s1')).toMatchObject({ 'Starts at': '0:00', Runs: 'about 2 min' });
    expect(facts('s2')).toMatchObject({ 'Starts at': '1:30', Runs: 'about 5 min' });
    expect(facts('s3')['Starts at']).toBe('6:30');
    expect(facts('s3').Runs).toBeUndefined(); // nothing after it to measure against
  });
  it('a screenplay slug carries no minutes', () => {
    const facts = cardOf('s1', input())!.facts.map((f) => f.label);
    expect(facts).not.toContain('Starts at');
  });
});
