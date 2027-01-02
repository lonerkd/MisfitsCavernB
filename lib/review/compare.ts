// What changed between two versions of the same thing (migration 20261219170000). A version of a script keeps its text;
// a version of any other thing keeps its label and plain fields, and a version of a board keeps its cards, frames and
// pins. These are pure: the Review panel and the client's review page both say, in plain words, what is new in a version
// against the one before it.

import { compareScripts } from '@/lib/scriptos/compare';
import { readableKind } from '@/lib/studio/canvas';

export type FieldValue = string | number | boolean | Array<string | number | boolean>;

export type ThingData = {
  type: 'thing';
  kind: string;
  label: string;
  fields?: Record<string, FieldValue>;
  media?: { kind?: string; storage_path?: string; external_url?: string; mime_type?: string };
  /** What the thing was linked to when this version was kept (migration 20270102100000); none on older versions. */
  links?: ThingLink[];
};
export type ThingLink = { dir: 'to' | 'from'; kind: string; entity_kind: string; label: string };
export type BoardCardData = {
  id: string;
  x: number; y: number; w: number; z: number;
  note?: string;
  group_id?: string;
  media?: { id: string; kind: string; title: string; storage_path?: string; external_url?: string };
  entity?: { id: string; kind: string; label: string };
  pins?: Array<{ id: string; x: number; y: number; text: string }>;
};
export type BoardGroupData = { id: string; label: string; x: number; y: number; w: number; h: number };
export type BoardData = {
  type: 'board';
  label: string;
  template?: string;
  items: BoardCardData[];
  groups: BoardGroupData[];
  media_ids?: string[];
};
export type VersionData = ThingData | BoardData;

/** The links a version kept, read safely: only well-formed entries. */
function readLinks(raw: unknown): ThingLink[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.filter((l): l is ThingLink => isRecord(l) && (l.dir === 'to' || l.dir === 'from') && typeof l.kind === 'string' && typeof l.entity_kind === 'string' && typeof l.label === 'string');
  return out.length ? out : undefined;
}

/** A snapshot the database kept, read safely: anything else is null. */
export function readVersionData(raw: unknown): VersionData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (d.type === 'thing' && typeof d.kind === 'string') {
    return { type: 'thing', kind: d.kind, label: typeof d.label === 'string' ? d.label : '', fields: isRecord(d.fields) ? d.fields as Record<string, FieldValue> : {}, media: isRecord(d.media) ? d.media as ThingData['media'] : undefined, links: readLinks(d.links) };
  }
  if (d.type === 'board') {
    return {
      type: 'board', label: typeof d.label === 'string' ? d.label : '', template: typeof d.template === 'string' ? d.template : undefined,
      items: Array.isArray(d.items) ? d.items as BoardCardData[] : [], groups: Array.isArray(d.groups) ? d.groups as BoardGroupData[] : [],
      media_ids: Array.isArray(d.media_ids) ? d.media_ids as string[] : [],
    };
  }
  return null;
}
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A field's key as a person reads it: `time_of_day` is "Time of day". */
export function fieldName(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : key;
}
/** A field's value as a person reads it. */
export function fieldValue(v: FieldValue | undefined): string {
  if (v === undefined) return '';
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
}
/** The fields of a thing in a stable order, for showing. */
export function thingFields(d: ThingData): Array<{ key: string; name: string; value: string }> {
  return Object.keys(d.fields ?? {}).sort().map((key) => ({ key, name: fieldName(key), value: fieldValue(d.fields?.[key]) }));
}

/** One kept link in a few words: "Linked to Scene: Opening" (a link kind other than the plain one is named). */
export function linkLine(l: ThingLink): string {
  const what = `${readableKind(l.entity_kind)}: ${l.label}`;
  const way = l.kind === 'about' ? '' : ` (${l.kind.replace(/_/g, ' ')})`;
  return l.dir === 'to' ? `Linked to ${what}${way}` : `Linked from ${what}${way}`;
}
/** The links of a thing in a stable order, for showing. */
export function thingLinks(d: ThingData): string[] {
  return (d.links ?? []).map(linkLine);
}

/** What a card on a board shows, in a few words. */
export function cardLine(c: BoardCardData): string {
  if (c.note) return c.note.length > 60 ? `${c.note.slice(0, 57)}…` : c.note;
  if (c.entity) return `${readableKind(c.entity.kind)}: ${c.entity.label}`;
  if (c.media) return c.media.title || 'A library item';
  return 'A card';
}

const same = (a: FieldValue | undefined, b: FieldValue | undefined) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const quoted = (s: string) => `“${s}”`;

/** Each change from one version of a thing to the next, in plain words. */
export function thingChanges(before: ThingData, after: ThingData): string[] {
  const out: string[] = [];
  if (before.label !== after.label) out.push(`Renamed from ${quoted(before.label)} to ${quoted(after.label)}`);
  const keys = Array.from(new Set([...Object.keys(before.fields ?? {}), ...Object.keys(after.fields ?? {})])).sort();
  for (const key of keys) {
    const a = before.fields?.[key];
    const b = after.fields?.[key];
    if (same(a, b)) continue;
    const name = fieldName(key);
    if (a === undefined) out.push(`${name} added: ${fieldValue(b)}`);
    else if (b === undefined) out.push(`${name} taken out (was ${fieldValue(a)})`);
    else out.push(`${name}: ${fieldValue(a)} → ${fieldValue(b)}`);
  }
  // A version with no links key (older, or nothing linked) reads as no links, so the first version that holds some reports them as new.
  {
    const was = new Map((before.links ?? []).map((l) => [linkLine(l), l]));
    const now = new Map((after.links ?? []).map((l) => [linkLine(l), l]));
    for (const k of now.keys()) if (!was.has(k)) out.push(k);
    for (const k of was.keys()) if (!now.has(k)) out.push(`No longer ${k.charAt(0).toLowerCase()}${k.slice(1)}`);
  }
  if ((before.media?.storage_path ?? before.media?.external_url) !== (after.media?.storage_path ?? after.media?.external_url)) out.push('The file is a new one');
  return out;
}

/** Each change from one version of a board to the next: cards added, taken off, moved, resized or rewritten; frames; pins. */
export function boardChanges(before: BoardData, after: BoardData): string[] {
  const out: string[] = [];
  if (before.label !== after.label) out.push(`Renamed from ${quoted(before.label)} to ${quoted(after.label)}`);
  const was = new Map(before.items.map((c) => [c.id, c]));
  const now = new Map(after.items.map((c) => [c.id, c]));
  for (const c of after.items) if (!was.has(c.id)) out.push(`Added ${quoted(cardLine(c))}`);
  for (const c of before.items) if (!now.has(c.id)) out.push(`Took off ${quoted(cardLine(c))}`);
  for (const c of after.items) {
    const old = was.get(c.id);
    if (!old) continue;
    const what: string[] = [];
    if ((old.note ?? '') !== (c.note ?? '')) what.push('rewrote it');
    if (Math.abs(old.x - c.x) > 0.5 || Math.abs(old.y - c.y) > 0.5) what.push('moved it');
    if (Math.abs(old.w - c.w) > 0.5) what.push(c.w > old.w ? 'made it bigger' : 'made it smaller');
    if ((old.group_id ?? null) !== (c.group_id ?? null)) what.push(c.group_id ? 'put it in a frame' : 'took it out of its frame');
    const pinsBefore = (old.pins ?? []).length;
    const pinsAfter = (c.pins ?? []).length;
    if (pinsAfter > pinsBefore) what.push(pinsAfter - pinsBefore === 1 ? 'added a pin' : `added ${pinsAfter - pinsBefore} pins`);
    if (pinsAfter < pinsBefore) what.push(pinsBefore - pinsAfter === 1 ? 'took a pin off' : `took ${pinsBefore - pinsAfter} pins off`);
    if (what.length) out.push(`${quoted(cardLine(c))}: ${what.join(', ')}`);
  }
  const framesBefore = new Map(before.groups.map((g) => [g.id, g]));
  const framesAfter = new Map(after.groups.map((g) => [g.id, g]));
  for (const g of after.groups) {
    const old = framesBefore.get(g.id);
    if (!old) out.push(`New frame ${quoted(g.label)}`);
    else if (old.label !== g.label) out.push(`Frame ${quoted(old.label)} is now ${quoted(g.label)}`);
  }
  for (const g of before.groups) if (!framesAfter.has(g.id)) out.push(`Took away the frame ${quoted(g.label)}`);
  return out;
}

/** Each change from one version of a script to the next, as a short count. */
export function scriptChanges(before: string, after: string): string[] {
  if (before === after) return [];
  const c = compareScripts(before, after);
  if (c.identical) return [];
  const { scenes, words } = c.stats;
  const out: string[] = [];
  if (scenes.added) out.push(scenes.added === 1 ? 'A new scene' : `${scenes.added} new scenes`);
  if (scenes.removed) out.push(scenes.removed === 1 ? 'A scene cut' : `${scenes.removed} scenes cut`);
  if (scenes.changed) out.push(scenes.changed === 1 ? 'A scene changed' : `${scenes.changed} scenes changed`);
  if (scenes.moved) out.push(scenes.moved === 1 ? 'A scene moved' : `${scenes.moved} scenes moved`);
  if (words.added || words.removed) out.push(`${words.added} words in, ${words.removed} out`);
  return out.length ? out : ['The wording changed'];
}

export type Comparable = { snapshot: string; snapshot_data?: unknown };

/** What changed from `before` to `after`, two versions of the same thing, in plain words (empty when nothing did). */
export function versionChanges(before: Comparable, after: Comparable): string[] {
  const a = readVersionData(before.snapshot_data);
  const b = readVersionData(after.snapshot_data);
  if (a?.type === 'thing' && b?.type === 'thing') return thingChanges(a, b);
  if (a?.type === 'board' && b?.type === 'board') return boardChanges(a, b);
  return scriptChanges(before.snapshot ?? '', after.snapshot ?? '');
}

/** The version just before `v` of the same thing, from a list that may hold others. */
export function previousOf<T extends { id: string; number: number; key: string }>(list: readonly T[], v: T): T | null {
  let best: T | null = null;
  for (const o of list) if (o.key === v.key && o.number < v.number && (!best || o.number > best.number)) best = o;
  return best;
}
