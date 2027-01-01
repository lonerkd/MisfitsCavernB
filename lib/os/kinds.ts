// Open entity kinds (Project OS slice 5, BACKLOG 3.63): the kinds of thing a project keeps besides the film graph's own (scenes,
// characters, places, days). A pack names the kinds its projects usually have (a podcast: episode, guest, segment); the owner may
// add a kind of their own (`settings.kinds`); and any item may carry fields nobody declared. The rows are `project_items`
// (`20261206000100`), each with an `entities` row under its own id, so it has a card and links like a scene.
// Pure: no Supabase, safe in tests. Everything read from storage is read defensively; a malformed kind or field is dropped.

import type { Dept } from '../guides/steps';
import { TIERS, type Tier } from '../core/provenance';

// `Record` so a department added to the guide cannot be forgotten here.
const DEPTS: Record<Dept, true> = { direction: true, production: true, writing: true, camera: true, sound: true, art: true, performer: true, post: true, other: true };
const isDept = (d: unknown): d is Dept => typeof d === 'string' && Object.prototype.hasOwnProperty.call(DEPTS, d);

export type FieldType = 'text' | 'longtext' | 'number' | 'date' | 'select' | 'check';
export interface FieldDef { key: string; label: string; type: FieldType; options?: string[] }
export interface KindDef { kind: string; label: string; plural: string; fields: FieldDef[]; /** Who answers its questions; absent: the brain's own table (lib/brain/units). */ departments?: Dept[]; /** Where it sits in a thing's provenance (lib/core/provenance); absent: concept. */ tier?: Tier }
export type FieldValue = string | number | boolean;
export type Fields = Record<string, FieldValue>;

/** The kinds that already have their own tables; an open kind cannot take one of these names (the database refuses it too). */
export const BUILT_IN_KINDS: ReadonlySet<string> = new Set([
  'scene', 'character', 'location', 'shoot_day', 'task', 'document', 'media', 'deliverable', 'ad_reference', 'brand_rule', 'note',
]);

const SLUG = /^[a-z][a-z0-9_]{1,31}$/;
const FIELD_KEY = /^[a-z][a-z0-9_]{0,31}$/;
export const MAX_FIELDS = 40;
export const MAX_TEXT = 4000;

const text = (key: string, label: string): FieldDef => ({ key, label, type: 'text' });
const note = (key = 'notes', label = 'Notes'): FieldDef => ({ key, label, type: 'longtext' });
const pick = (key: string, label: string, options: string[]): FieldDef => ({ key, label, type: 'select', options });

/**
 * A spark promoted into the project (BACKLOG 3.88, slice 5). Known to `kindDefOf`, in no pack and not free: it comes only from the spark
 * field's Promote, so the Things panel never offers an "add a Spark" row.
 */
export const SPARK: KindDef = {
  kind: 'spark', label: 'Spark', plural: 'Sparks', tier: 'spark',
  fields: [{ key: 'text', label: 'What was kept', type: 'longtext' }, { key: 'url', label: 'Link', type: 'text' }],
};

/** What every project may keep, whatever its pack. */
const FREE: KindDef[] = [
  { kind: 'idea', label: 'Idea', plural: 'Ideas', fields: [pick('status', 'Status', ['Loose', 'Worth a try', 'In use', 'Dropped']), note()] },
  // A call with people outside the Cavern (a table read, a client review, a production meeting); its card can make a Google Meet
  // link and say who joined (owner, 2026-12-26).
  { kind: 'meeting', label: 'Meeting', plural: 'Meetings', fields: [
    { key: 'date', label: 'Date', type: 'date' }, text('time', 'Time'), text('with', 'With'), text('meet', 'Meet link'), note(),
  ] },
];

/** The kinds every project has, whatever its pack. */
export const FREE_KINDS: ReadonlySet<string> = new Set(FREE.map((k) => k.kind));

// A podcast's segments are its script's scenes (the script reader makes them), so they are not a kind of their own.
const PODCAST: KindDef[] = [
  { kind: 'episode', tier: 'craft', label: 'Episode', plural: 'Episodes', fields: [
    { key: 'number', label: 'Number', type: 'number' },
    pick('status', 'Status', ['Idea', 'Booked', 'Recorded', 'Edited', 'Published']),
    { key: 'air_date', label: 'Air date', type: 'date' }, note(),
  ] },
  { kind: 'guest', label: 'Guest', plural: 'Guests', fields: [
    text('about', 'Who they are'), text('contact', 'How to reach them'), pick('status', 'Status', ['Pitched', 'Booked', 'Recorded', 'Declined']), note(),
  ] },
];

const DOCUMENTARY: KindDef[] = [
  { kind: 'interview', label: 'Interview', plural: 'Interviews', fields: [
    text('subject', 'Subject'), { key: 'when', label: 'When', type: 'date' }, pick('status', 'Status', ['Wanted', 'Booked', 'Filmed', 'Transcribed']), note(),
  ] },
  { kind: 'source', tier: 'reference', label: 'Source', plural: 'Sources', fields: [
    pick('type', 'Type', ['Archive', 'Document', 'Book', 'Person', 'Footage']), text('link', 'Where it is'), { key: 'cleared', label: 'Rights cleared', type: 'check' }, note(),
  ] },
];

// A game's script holds its story and dialogue; what the team also tracks is the build of the game itself.
const GAME: KindDef[] = [
  { kind: 'level', tier: 'craft', label: 'Level', plural: 'Levels', fields: [
    { key: 'number', label: 'Number', type: 'number' }, text('setting', 'Setting'),
    pick('status', 'Status', ['Idea', 'Blockout', 'Playable', 'Polished', 'Locked']), { key: 'par_minutes', label: 'Par time (minutes)', type: 'number' }, note(),
  ] },
  { kind: 'quest', tier: 'craft', label: 'Quest', plural: 'Quests', fields: [
    text('giver', 'Who gives it'), pick('status', 'Status', ['Idea', 'Written', 'Implemented', 'Tested']), { key: 'optional', label: 'Optional', type: 'check' }, note(),
  ] },
  { kind: 'mechanic', label: 'Mechanic', plural: 'Mechanics', fields: [
    pick('status', 'Status', ['Idea', 'Prototype', 'In the build', 'Cut']), note(),
  ] },
  { kind: 'npc', label: 'Character in the game', plural: 'Characters in the game', fields: [
    text('role', 'Role in the game'), pick('status', 'Status', ['Idea', 'Written', 'Voiced', 'Implemented']), note(),
  ] },
];

const num = (key: string, label: string): FieldDef => ({ key, label, type: 'number' });
const day = (key: string, label: string): FieldDef => ({ key, label, type: 'date' });
const yes = (key: string, label: string): FieldDef => ({ key, label, type: 'check' });

// Music (creative core, BACKLOG 3.80): a single, an EP or an album. The lyrics are the script (the lyrics reader makes each verse,
// chorus and bridge a section); what the artist also tracks is each song's road from written to mastered, the sessions it is recorded
// in, who wrote and played on it (and their agreed share of it, the split sheet), and the release it goes out on.
const TRACK_STATUS = ['Idea', 'Written', 'Demoed', 'Recorded', 'Mixed', 'Mastered'];
const MUSIC: KindDef[] = [
  { kind: 'track', tier: 'craft', label: 'Track', plural: 'Tracks', fields: [
    num('number', 'Track number'), pick('status', 'Status', TRACK_STATUS), text('key', 'Key'), num('bpm', 'Tempo (BPM)'),
    text('length', 'Length'), text('writers', 'Written by'), text('isrc', 'ISRC'), yes('explicit', 'Explicit'), note(),
  ] },
  { kind: 'session', tier: 'constraint', label: 'Session', plural: 'Sessions', fields: [
    day('when', 'When'), text('studio', 'Studio'), text('engineer', 'Engineer'), text('tracking', 'What is tracked'),
    pick('status', 'Status', ['Booked', 'Done', 'Cancelled']), note(),
  ] },
  { kind: 'collaborator', label: 'Collaborator', plural: 'Collaborators', fields: [
    pick('role', 'Role', ['Writer', 'Producer', 'Featured artist', 'Musician', 'Engineer', 'Vocalist']),
    num('split', 'Writing share (%)'), text('pro', 'PRO and IPI'), text('contact', 'How to reach them'),
    pick('status', 'Status', ['Proposed', 'Agreed', 'Signed']), note(),
  ] },
  { kind: 'release', tier: 'release', label: 'Release', plural: 'Releases', fields: [
    pick('type', 'Type', ['Single', 'EP', 'Album']), day('release_date', 'Release date'), text('distributor', 'Distributor'),
    text('upc', 'UPC'), pick('status', 'Status', ['Planning', 'Sent to distributor', 'Scheduled', 'Out']), note(),
  ] },
];

// Book: a novel, a nonfiction book or a comic. The manuscript is the script (read as prose, its headings are the chapters' sections);
// what the writer also tracks is each chapter's state and length, the readers who give notes, the agents and publishers queried, and
// for a comic, each page from script to letters.
const BOOK: KindDef[] = [
  { kind: 'chapter', tier: 'craft', label: 'Chapter', plural: 'Chapters', fields: [
    num('number', 'Number'), pick('status', 'Status', ['Outlined', 'Drafted', 'Revised', 'Edited', 'Final']), num('words', 'Words'),
    text('pov', 'Point of view'), text('purpose', 'What it does in the book'), note(),
  ] },
  { kind: 'comic_page', tier: 'craft', label: 'Comic page', plural: 'Comic pages', fields: [
    num('number', 'Page'), num('panels', 'Panels'), pick('status', 'Status', ['Script', 'Thumbnails', 'Pencils', 'Inks', 'Colours', 'Letters']), note(),
  ] },
  { kind: 'reader', label: 'Beta reader', plural: 'Beta readers', fields: [
    day('due', 'Notes due'), pick('status', 'Status', ['Asked', 'Reading', 'Notes in', 'Thanked']), note('notes', 'What they said'),
  ] },
  { kind: 'submission', tier: 'release', label: 'Submission', plural: 'Submissions', fields: [
    pick('type', 'To', ['Agent', 'Publisher', 'Contest', 'Magazine']), day('sent', 'Sent'),
    pick('status', 'Status', ['Sent', 'Partial requested', 'Full requested', 'Offer', 'Passed', 'No reply']), note(),
  ] },
];

// Design: visual art, a brand or an illustration. The brief is the script; what the designer also tracks is the concepts shown, the
// rounds of revision with the client, and every asset that must be handed over, at its size and in its format.
const DESIGN: KindDef[] = [
  { kind: 'concept', label: 'Concept', plural: 'Concepts', fields: [
    pick('status', 'Status', ['Sketch', 'Presented', 'Chosen', 'Dropped']), text('idea', 'The idea in a line'), note(),
  ] },
  { kind: 'round', label: 'Revision round', plural: 'Revision rounds', fields: [
    num('number', 'Round'), day('due', 'Feedback due'), pick('status', 'Status', ['Sent', 'Feedback in', 'Done']), note('feedback', 'What came back'),
  ] },
  { kind: 'asset', label: 'Asset', plural: 'Assets', fields: [
    text('size', 'Size (pixels or print size)'), pick('format', 'Format', ['PNG', 'JPG', 'SVG', 'PDF', 'Source file']),
    pick('status', 'Status', ['To do', 'In progress', 'Approved', 'Delivered']), note(),
  ] },
];

// A YouTube video: the script is the script; besides the shoot (borrowed from film, it is the same work), a channel tracks the
// sponsors it owes a read, the thumbnail it will test, and the shorts it cuts from the video.
const YOUTUBE: KindDef[] = [
  { kind: 'sponsor', label: 'Sponsor', plural: 'Sponsors', fields: [
    num('rate', 'Rate'), day('due', 'Live by'), text('talking_points', 'What the read must say'),
    pick('status', 'Status', ['Pitched', 'Agreed', 'Script approved', 'Live', 'Paid']), note(),
  ] },
  { kind: 'thumbnail', label: 'Thumbnail idea', plural: 'Thumbnail ideas', fields: [
    text('text_on_it', 'Words on it'), pick('status', 'Status', ['Idea', 'Mocked up', 'Testing', 'Chosen', 'Dropped']), note(),
  ] },
  { kind: 'short', tier: 'craft', label: 'Short', plural: 'Shorts', fields: [
    text('from', 'Cut from (time in the video)'), day('post_date', 'Post date'), pick('status', 'Status', ['Idea', 'Cut', 'Posted']), note(),
  ] },
];

// A blog or newsletter: each piece from idea to published, and the sources it quotes.
const BLOG: KindDef[] = [
  { kind: 'piece', tier: 'craft', label: 'Piece', plural: 'Pieces', fields: [
    pick('status', 'Status', ['Idea', 'Outlined', 'Drafted', 'Edited', 'Scheduled', 'Published']), day('publish_date', 'Publish date'),
    num('words', 'Words'), text('link', 'Where it is published'), note(),
  ] },
  { kind: 'source', tier: 'reference', label: 'Source', plural: 'Sources', fields: [
    text('link', 'Where it is'), yes('quoted', 'Quoted'), yes('checked', 'Fact checked'), note(),
  ] },
];

/** The packs the suite knows by name. */
export type PackId = 'podcast' | 'documentary' | 'game' | 'music' | 'book' | 'design' | 'youtube' | 'blog' | 'free';

/** The format each named pack belongs to (`project_formats.name`). */
export const PACK_FORMATS: Readonly<Record<Exclude<PackId, 'free'>, string>> = {
  podcast: 'Podcast', documentary: 'Documentary', game: 'Video Game', music: 'Music', book: 'Book', design: 'Design', youtube: 'YouTube', blog: 'Blog / Newsletter',
};

/**
 * The packs that are new and still being proven (owner decision 2, creative core plan, 2026-12-19): shown with a Beta label wherever
 * a format is picked or named. Film stays the launch pack; these ship beta.
 */
export const BETA_FORMATS: ReadonlySet<string> = new Set(['Music', 'Book', 'Design', 'YouTube', 'Blog / Newsletter']);
export function isBetaFormat(name: string | null | undefined): boolean {
  return !!name && [...BETA_FORMATS].some((b) => b.toLowerCase() === name.trim().toLowerCase());
}

const PACK_KINDS: Readonly<Record<Exclude<PackId, 'free'>, KindDef[]>> = {
  podcast: PODCAST, documentary: DOCUMENTARY, game: GAME, music: MUSIC, book: BOOK, design: DESIGN, youtube: YOUTUBE, blog: BLOG,
};

/** A pack's id for a project's format (by name; a format the suite does not know has only the free kinds). */
export function packOf(format: string | null | undefined): PackId {
  const f = (format ?? '').trim().toLowerCase();
  for (const [id, name] of Object.entries(PACK_FORMATS)) if (name.toLowerCase() === f) return id as PackId;
  return 'free';
}

/**
 * What a format's own row says its kinds are (`project_formats.kinds`, edited in Admin › Formats), by lower-cased format name.
 * A format with kinds in its row uses them; one without keeps the built-in pack of its name.
 */
export type FormatKinds = Readonly<Record<string, KindDef[]>>;

/** The kinds a main format has, and those of its companion formats (a feature with a companion podcast also has episodes and guests). */
export function packKinds(format: string | null | undefined, companions: ReadonlyArray<string> = [], rows: FormatKinds = {}): KindDef[] {
  const out: KindDef[] = [];
  for (const f of [format, ...companions]) {
    const own = rows[(f ?? '').trim().toLowerCase()];
    const p = packOf(f);
    for (const k of own?.length ? own : p === 'free' ? [] : PACK_KINDS[p]) if (!out.some((o) => o.kind === k.kind)) out.push(k);
  }
  return [...out.filter((k) => !FREE.some((f) => f.kind === k.kind)), ...FREE];
}

/** A name a person typed → a kind's slug, or null when it makes none or is a built-in one. */
export function slugOfKind(name: string): string | null {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return SLUG.test(slug) && !BUILT_IN_KINDS.has(slug) ? slug : null;
}

const isFieldType = (t: unknown): t is FieldType => t === 'text' || t === 'longtext' || t === 'number' || t === 'date' || t === 'select' || t === 'check';

export function toFieldDef(raw: unknown): FieldDef | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== 'string' || !FIELD_KEY.test(r.key) || typeof r.label !== 'string' || !r.label.trim() || !isFieldType(r.type)) return null;
  const options = Array.isArray(r.options) ? r.options.filter((o): o is string => typeof o === 'string' && !!o.trim()).slice(0, 20) : undefined;
  if (r.type === 'select' && !options?.length) return null;
  return { key: r.key, label: r.label.trim().slice(0, 60), type: r.type, ...(r.type === 'select' ? { options } : {}) };
}

/** The owner's own kinds (`settings.kinds`), read defensively. */
export function toCustomKinds(raw: unknown): KindDef[] {
  if (!Array.isArray(raw)) return [];
  const out: KindDef[] = [];
  for (const k of raw.slice(0, 30)) {
    if (!k || typeof k !== 'object') continue;
    const r = k as Record<string, unknown>;
    if (typeof r.kind !== 'string' || !SLUG.test(r.kind) || BUILT_IN_KINDS.has(r.kind) || typeof r.label !== 'string' || !r.label.trim()) continue;
    if (out.some((o) => o.kind === r.kind)) continue;
    const label = r.label.trim().slice(0, 40);
    const plural = typeof r.plural === 'string' && r.plural.trim() ? r.plural.trim().slice(0, 40) : `${label}s`;
    const fields = Array.isArray(r.fields) ? r.fields.map(toFieldDef).filter((f): f is FieldDef => !!f) : [];
    const departments = Array.isArray(r.departments) ? [...new Set(r.departments.filter(isDept))] : [];
    const tier = typeof r.tier === 'string' && (TIERS as readonly string[]).includes(r.tier) && r.tier !== 'spark' ? (r.tier as Tier) : null;
    out.push({ kind: r.kind, label, plural, fields, ...(departments.length ? { departments } : {}), ...(tier ? { tier } : {}) });
  }
  return out;
}

/** The kinds a project offers: its pack's, then its own (an owner's kind named like a pack's replaces it). */
export function kindsFor(format: string | null | undefined, custom: unknown, companions: ReadonlyArray<string> = [], rows: FormatKinds = {}): KindDef[] {
  const own = toCustomKinds(custom);
  return [...packKinds(format, companions, rows).filter((k) => !own.some((o) => o.kind === k.kind)), ...own];
}

/** A kind the project has no definition for (an item written before the owner took it away) still shows, with no declared fields. */
export function kindDefOf(kinds: KindDef[], kind: string): KindDef {
  return kinds.find((k) => k.kind === kind) ?? (kind === 'spark' ? SPARK : undefined) ?? { kind, label: kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), plural: `${kind.replace(/_/g, ' ')}s`, fields: [] };
}

/** An item's stored fields, read defensively: only keys, strings, finite numbers and booleans survive. */
export function toFields(raw: unknown): Fields {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Fields = {};
  for (const [key, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_FIELDS)) {
    if (!FIELD_KEY.test(key)) continue;
    if (typeof v === 'string') out[key] = v.slice(0, MAX_TEXT);
    else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
    else if (typeof v === 'boolean') out[key] = v;
  }
  return out;
}

/** A free field's key from the words a person gave it. */
export function fieldKeyOf(name: string): string | null {
  const key = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return FIELD_KEY.test(key) ? key : null;
}

/**
 * Fields ready to save: a declared field keeps its type (a number stays a number or goes; a select keeps only one of its options;
 * empty values are left out), and an undeclared one is kept as free text. Returns the fields, or the first problem in words.
 */
export function cleanFields(def: KindDef | null, input: Record<string, FieldValue | undefined>): { fields: Fields } | { error: string } {
  const declared = new Map((def?.fields ?? []).map((f) => [f.key, f]));
  const out: Fields = {};
  for (const [key, v] of Object.entries(input)) {
    if (v === undefined || v === '' || v === null) continue;
    if (!FIELD_KEY.test(key)) return { error: `“${key}” is not a name a field can have.` };
    const d = declared.get(key);
    if (!d) {
      out[key] = typeof v === 'string' ? v.slice(0, MAX_TEXT) : v;
      continue;
    }
    if (d.type === 'number') {
      const n = typeof v === 'number' ? v : Number(String(v).trim());
      if (!Number.isFinite(n)) return { error: `${d.label} needs a number.` };
      out[key] = n;
    } else if (d.type === 'check') {
      out[key] = v === true || v === 'true';
    } else if (d.type === 'select') {
      if (!d.options?.includes(String(v))) return { error: `${d.label} has to be one of: ${d.options?.join(', ')}.` };
      out[key] = String(v);
    } else if (d.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return { error: `${d.label} needs a date.` };
      out[key] = String(v);
    } else {
      out[key] = String(v).slice(0, MAX_TEXT);
    }
  }
  if (Object.keys(out).length > MAX_FIELDS) return { error: `An item keeps at most ${MAX_FIELDS} fields.` };
  return { fields: out };
}

/** How a stored value reads on a card. */
export function showValue(def: FieldDef | undefined, v: FieldValue): string {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
}

/** The label a field has on a card: its declared one, else its key made readable. */
export function fieldLabel(def: KindDef, key: string): string {
  return def.fields.find((f) => f.key === key)?.label ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/**
 * The owner's kinds after adding a field to one of them: the field is read like any stored one (a bad key, a select with no options
 * or a repeat of a key it already has comes back as an error in words). Only the owner's own kinds take fields; a pack's are fixed.
 */
export function withField(own: KindDef[], kind: string, field: { name: string; type: FieldType; options?: string[] }): { kinds: KindDef[] } | { error: string } {
  const def = own.find((k) => k.kind === kind);
  if (!def) return { error: 'Only a kind you named yourself takes fields of its own.' };
  const key = fieldKeyOf(field.name);
  if (!key) return { error: 'A field needs a name made of letters or numbers.' };
  if (def.fields.some((f) => f.key === key)) return { error: 'It already has that field.' };
  if (def.fields.length >= 12) return { error: 'A kind takes at most 12 declared fields.' };
  const made = toFieldDef({ key, label: field.name.trim(), type: field.type, options: field.options });
  if (!made) return { error: field.type === 'select' ? 'A pick-one field needs at least one option.' : 'That field could not be made.' };
  return { kinds: own.map((k) => (k.kind === kind ? { ...k, fields: [...k.fields, made] } : k)) };
}

/** The owner's kinds without one of a kind's declared fields (values already saved on items stay, shown as free fields). */
export function withoutField(own: KindDef[], kind: string, key: string): KindDef[] {
  return own.map((k) => (k.kind === kind ? { ...k, fields: k.fields.filter((f) => f.key !== key) } : k));
}

const TYPE_WORDS: Record<string, FieldType> = { text: 'text', longtext: 'longtext', number: 'number', date: 'date', check: 'check' };

/**
 * Kinds as plain lines, for the admin to type: `Episode/Episodes: Number (number), Status (Idea | Booked), Air date (date), Notes (longtext)`.
 * A field's type is in brackets: text (the default), longtext, number, date, check, or a list of choices split by `|`.
 * Square brackets after the name say which departments answer it: `Guest [production, direction]: Who`.
 */
export function kindsText(kinds: ReadonlyArray<KindDef>): string {
  return kinds.map((k) => {
    const fields = k.fields.map((f) => f.type === 'select' ? `${f.label} (${(f.options ?? []).join(' | ')})` : f.type === 'text' ? f.label : `${f.label} (${f.type})`);
    const who = k.departments?.length ? ` [${k.departments.join(', ')}]` : '';
    return `${k.label}${k.plural !== `${k.label}s` ? `/${k.plural}` : ''}${who}: ${fields.join(', ')}`.trimEnd();
  }).join('\n');
}

/** The lines `kindsText` writes, back into kinds; the first problem in words when a line cannot be read. */
export function parseKindsText(input: string): { kinds: KindDef[] } | { error: string } {
  const kinds: KindDef[] = [];
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    const named = (colon < 0 ? line : line.slice(0, colon)).trim().match(/^(.*?)\s*(?:\[([^\]]*)\])?$/);
    const head = named?.[1] ?? '';
    const words = (named?.[2] ?? '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
    const unknown = words.find((d) => !isDept(d));
    if (unknown) return { error: `“${unknown}” is not a department (${Object.keys(DEPTS).join(', ')})` };
    const departments = [...new Set(words.filter(isDept))];
    const [labelPart, pluralPart] = head.split('/').map((x) => x.trim());
    const kind = slugOfKind(labelPart ?? '');
    if (!kind) return { error: `“${head}” cannot be a kind name (use letters and numbers, and not a name the suite already uses)` };
    if (kinds.some((k) => k.kind === kind)) return { error: `“${labelPart}” is listed twice` };
    const label = labelPart.slice(0, 40);
    const fields: FieldDef[] = [];
    for (const part of colon < 0 ? [] : line.slice(colon + 1).split(',')) {
      const f = part.trim();
      if (!f) continue;
      const m = f.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      const fieldLabel = (m ? m[1] : f).trim();
      const key = fieldKeyOf(fieldLabel);
      if (!key) return { error: `“${f}” in ${label} cannot be a field name` };
      if (fields.some((x) => x.key === key)) return { error: `${label} has “${fieldLabel}” twice` };
      const inner = m ? m[2].trim().toLowerCase() : 'text';
      if (TYPE_WORDS[inner]) fields.push({ key, label: fieldLabel.slice(0, 60), type: TYPE_WORDS[inner] });
      else {
        const options = (m ? m[2] : '').split('|').map((o) => o.trim()).filter(Boolean).slice(0, 20);
        if (!options.length) return { error: `“${f}” in ${label}: say a type (number, date, check, longtext) or a list of choices split by |` };
        fields.push({ key, label: fieldLabel.slice(0, 60), type: 'select', options });
      }
    }
    kinds.push({ kind, label, plural: (pluralPart || `${label}s`).slice(0, 40), fields, ...(departments.length ? { departments } : {}) });
  }
  if (kinds.length > 12) return { error: 'A format can name at most 12 kinds' };
  return { kinds };
}

// ── Per-unit questions (brief/guide Slice 5) ──────────────────────────────────────────────────────────────────────
// A kind's declared fields are the questions each unit (each episode, each cut, each guest) is asked. A field counts as answered
// when the unit holds a value for it; free text notes and yes/no checks are not questions (an unticked box is an answer).

export interface UnitCoverage {
  /** The declared fields that are questions, each with how many of the units hold an answer. */
  fields: Array<{ key: string; label: string; answered: number; total: number }>;
  /** Per unit: the labels of the declared questions it has not answered yet, in field order. */
  missing: Record<string, string[]>;
  /** Units with every question answered. */
  complete: number;
}

const answered = (v: FieldValue | undefined) => v !== undefined && !(typeof v === 'string' && v.trim() === '');

export function unitCoverage(def: KindDef, units: Array<{ id: string; fields: Fields }>): UnitCoverage {
  const questions = def.fields.filter((f) => f.type !== 'longtext' && f.type !== 'check');
  const missing: Record<string, string[]> = {};
  let complete = 0;
  for (const u of units) {
    const gaps = questions.filter((f) => !answered(u.fields[f.key])).map((f) => f.label);
    missing[u.id] = gaps;
    if (!gaps.length) complete += 1;
  }
  return {
    fields: questions.map((f) => ({ key: f.key, label: f.label, answered: units.filter((u) => answered(u.fields[f.key])).length, total: units.length })),
    missing, complete,
  };
}
