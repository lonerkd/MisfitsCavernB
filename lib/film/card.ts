// The card: what the suite shows when you open a scene, character, location or
// shoot day — its facts, what the film graph connects it to, and what has been
// attached to it. Pure: the component only draws this.

import { kindName, type Entity, type EntityKind, type Link } from './links';
import { toFields, type KindDef } from '@/lib/os/kinds';
import type { ProjectItem } from './items';
import { scenesOnShootDay } from './on-day';

export interface CardScene {
  id: string;
  scene_number: number;
  heading: string | null;
  title: string;
  time_of_day: string | null;
  location: string | null;
  location_id: string | null;
  shoot_day: number | null;
  shoot_day_id: string | null;
}
export interface CardPlace { id: string; name: string }
export interface CardDay { id: string; day_number: number; shoot_date: string | null }
export interface CardCharacter { id: string; name: string }

export interface CardInput {
  entities: Entity[];
  links: Link[];
  scenes: CardScene[];
  characters: CardCharacter[];
  places: CardPlace[];
  days: CardDay[];
  /** scene id → upper-case names of the cast (graph first). */
  castOf: (scene: CardScene) => string[];
  sceneCharacters: Array<{ scene_id: string; character_id: string }>;
  /** scene id → the role-tool records linked to it, by tool (camera reports, costumes, …); absent when none. */
  recordsByScene?: ReadonlyMap<string, ReadonlyArray<{ label: string; count: number }>>;
  /** Open-kind items (episodes, guests, levels…) and the kinds the project defines, for their facts. */
  items?: ProjectItem[];
  kinds?: KindDef[];
}

export interface CardItem { id: string; label: string; kind: EntityKind; /** The link that attached it (attached groups only) — what Remove deletes. */ linkId?: string }
export interface CardGroup { title: string; items: CardItem[] }
export interface Card {
  id: string;
  kind: EntityKind;
  title: string;
  facts: Array<{ label: string; value: string }>;
  /** What the film graph itself connects this to (scenes, characters, place, day). */
  connected: CardGroup[];
  /** What has been attached with a link (tasks, documents, media, …), by kind. */
  attached: CardGroup[];
}

const GROUP_TITLE: Record<string, string> = {
  scene: 'Scenes', character: 'Characters', location: 'Locations', shoot_day: 'Days',
  task: 'Tasks', document: 'Documents', media: 'Media', note: 'Notes',
};
const KIND_ORDER: EntityKind[] = ['task', 'document', 'media', 'note', 'scene', 'character', 'location', 'shoot_day'];
/** Open kinds come after the built-in ones, in the order they were first met. */
const rankOf = (k: EntityKind) => { const i = KIND_ORDER.indexOf(k); return i < 0 ? KIND_ORDER.length : i; };

const key = (s: string | null | undefined) => (s ?? '').trim().toUpperCase();
const TIMESTAMP = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*[-–—]\s*\S/;
const seconds = (heading: string | null | undefined): number | null => {
  const m = (heading ?? '').trim().match(TIMESTAMP);
  if (!m) return null;
  return m[3] != null ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
};
const clock = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), r = sec % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`; };

/**
 * A rundown's own minutes: a section headed "0:45 - Sponsor" starts at 0:45, and runs until the next timed section starts.
 * Null for a scene whose heading carries no time (a screenplay's slug, an untimed section). The minutes are read off the heading,
 * so editing the heading edits them; nothing separate is stored.
 */
export function rundownTimes(scene: Pick<CardScene, 'id' | 'scene_number' | 'heading'>, all: ReadonlyArray<Pick<CardScene, 'scene_number' | 'heading'>>): { starts: string; runs: string | null } | null {
  const start = seconds(scene.heading);
  if (start == null) return null;
  const next = [...all].sort((a, b) => a.scene_number - b.scene_number).filter((s) => s.scene_number > scene.scene_number).map((s) => seconds(s.heading)).find((n) => n != null);
  const len = next != null && next > start ? next - start : null;
  return { starts: clock(start), runs: len == null ? null : len < 60 ? `${len} sec` : `about ${Math.round(len / 60)} min` };
}

const sceneLabel = (s: CardScene) => `${s.scene_number}. ${s.heading?.trim() || s.title}`;
const byNumber = (a: CardScene, b: CardScene) => a.scene_number - b.scene_number;

function sceneItems(list: CardScene[]): CardItem[] {
  return [...list].sort(byNumber).map((s) => ({ id: s.id, label: sceneLabel(s), kind: 'scene' as const }));
}

/** The place a scene is set, by id, else by name. */
function placeOf(scene: CardScene, places: CardPlace[]): CardPlace | undefined {
  return places.find((p) => p.id === scene.location_id) ?? places.find((p) => key(p.name) === key(scene.location));
}
/** The shoot day a scene is on, by id, else by number. */
function dayOf(scene: CardScene, days: CardDay[]): CardDay | undefined {
  return days.find((d) => d.id === scene.shoot_day_id) ?? (scene.shoot_day != null ? days.find((d) => d.day_number === scene.shoot_day) : undefined);
}

function attachedTo(id: string, input: CardInput): CardGroup[] {
  const byId = new Map(input.entities.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const groups = new Map<EntityKind, CardItem[]>();
  for (const l of input.links) {
    const other = l.from_entity === id ? l.to_entity : l.to_entity === id ? l.from_entity : null;
    if (!other || seen.has(other)) continue;
    const e = byId.get(other);
    if (!e) continue;
    seen.add(other);
    const list = groups.get(e.kind) ?? [];
    list.push({ id: e.id, label: e.label, kind: e.kind, linkId: l.id });
    groups.set(e.kind, list);
  }
  return [...groups.keys()].sort((a, b) => rankOf(a) - rankOf(b) || a.localeCompare(b)).map((k) => ({
    title: GROUP_TITLE[k] ?? `${kindName(k)}s`,
    items: groups.get(k)!.sort((a, b) => a.label.localeCompare(b.label)),
  }));
}

/** The card for an entity, or null when it isn't one the card knows (yet). */
export function cardOf(id: string, input: CardInput): Card | null {
  const entity = input.entities.find((e) => e.id === id);
  if (!entity) return null;
  const attached = attachedTo(id, input);
  const base = { id, kind: entity.kind, title: entity.label, attached };

  if (entity.kind === 'scene') {
    const scene = input.scenes.find((s) => s.id === id);
    if (!scene) return { ...base, facts: [], connected: [] };
    const place = placeOf(scene, input.places);
    const day = dayOf(scene, input.days);
    const cast = input.sceneCharacters
      .filter((l) => l.scene_id === id)
      .map((l) => input.characters.find((c) => c.id === l.character_id))
      .filter((c): c is CardCharacter => !!c)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ id: c.id, label: c.name, kind: 'character' as const }));
    const connected: CardGroup[] = [];
    if (cast.length) connected.push({ title: 'Characters', items: cast });
    if (place) connected.push({ title: 'Location', items: [{ id: place.id, label: place.name, kind: 'location' }] });
    if (day) connected.push({ title: 'Shoots on', items: [{ id: day.id, label: `Day ${day.day_number}`, kind: 'shoot_day' }] });
    const facts: Card['facts'] = [];
    const times = rundownTimes(scene, input.scenes);
    if (times) facts.push({ label: 'Starts at', value: times.starts }, ...(times.runs ? [{ label: 'Runs', value: times.runs }] : []));
    if (scene.time_of_day) facts.push({ label: 'Time', value: scene.time_of_day });
    if (!place && scene.location) facts.push({ label: 'Location', value: scene.location });
    if (!day) facts.push({ label: 'Schedule', value: 'Not scheduled yet' });
    const records = input.recordsByScene?.get(id);
    if (records?.length) facts.push({ label: 'Records', value: records.map((r) => `${r.count} ${r.label.toLowerCase()}`).join(', ') });
    if (!cast.length) {
      const names = input.castOf(scene);
      if (names.length) facts.push({ label: 'Cast', value: names.join(', ') });
    }
    return { ...base, facts, connected };
  }

  if (entity.kind === 'character') {
    const inScenes = input.sceneCharacters.filter((l) => l.character_id === id).map((l) => l.scene_id);
    const scenes = input.scenes.filter((s) => inScenes.includes(s.id));
    return {
      ...base,
      facts: [{ label: 'Appears in', value: `${scenes.length} scene${scenes.length === 1 ? '' : 's'}` }],
      connected: scenes.length ? [{ title: 'Scenes', items: sceneItems(scenes) }] : [],
    };
  }

  if (entity.kind === 'location') {
    const place = input.places.find((p) => p.id === id);
    const scenes = input.scenes.filter((s) => s.location_id === id || (!s.location_id && place && key(s.location) === key(place.name)));
    return {
      ...base,
      facts: [{ label: 'Scenes here', value: String(scenes.length) }],
      connected: scenes.length ? [{ title: 'Scenes', items: sceneItems(scenes) }] : [],
    };
  }

  if (entity.kind === 'shoot_day') {
    const day = input.days.find((d) => d.id === id);
    const scenes = day ? scenesOnShootDay(input.scenes, day) : input.scenes.filter((s) => s.shoot_day_id === id);
    const facts: Card['facts'] = [{ label: 'Scenes', value: String(scenes.length) }];
    if (day?.shoot_date) facts.unshift({ label: 'Date', value: day.shoot_date });
    return { ...base, facts, connected: scenes.length ? [{ title: 'Scenes', items: sceneItems(scenes) }] : [] };
  }

  // An open kind: its fields are the facts; what it is attached to is the rest.
  const item = input.items?.find((i) => i.id === id);
  if (item) {
    const def = input.kinds?.find((k) => k.kind === item.kind);
    const declared = def?.fields ?? [];
    const facts: Card['facts'] = [];
    for (const f of declared) {
      const v = item.fields[f.key];
      if (v !== undefined) facts.push({ label: f.label, value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v) });
    }
    for (const [key, v] of Object.entries(toFields(item.fields))) {
      if (declared.some((f) => f.key === key)) continue;
      facts.push({ label: key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v) });
    }
    return { ...base, facts, connected: [] };
  }

  // task, document, media: their own tools draw them; the card shows what they are attached to.
  return { ...base, facts: [], connected: [] };
}

const GRAPH_KINDS: EntityKind[] = ['scene', 'character', 'location', 'shoot_day'];

/**
 * What can be attached to this entity: any other entity not already linked to
 * it, except two film-graph things (scenes, characters, places, days are
 * joined by the graph itself, not by hand). Filtered by the typed text and
 * ordered tasks, documents, media first.
 */
export function attachCandidates(id: string, entities: Entity[], links: Link[], query: string, limit = 8): Entity[] {
  const self = entities.find((e) => e.id === id);
  if (!self) return [];
  const linked = new Set<string>();
  for (const l of links) {
    if (l.from_entity === id) linked.add(l.to_entity);
    else if (l.to_entity === id) linked.add(l.from_entity);
  }
  const q = query.trim().toLowerCase();
  const rank = rankOf;
  return entities
    .filter((e) => e.id !== id && !linked.has(e.id))
    .filter((e) => !(GRAPH_KINDS.includes(self.kind) && GRAPH_KINDS.includes(e.kind)))
    .filter((e) => !q || e.label.toLowerCase().includes(q))
    .sort((a, b) => rank(a.kind) - rank(b.kind) || a.label.localeCompare(b.label))
    .slice(0, limit);
}
