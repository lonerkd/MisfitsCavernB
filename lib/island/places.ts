// The Map's places: every tool's one canonical home, in pipeline columns.
// Owner doctrine, 2026-12-11: the island switches places like it switches
// projects; direct controls live in their workflows. A place's home cell
// never moves — recency and adjacency glow around it, they never relocate
// it (ISLAND-SWITCHING.md). Hrefs are Places, resolved by placeHref, so a
// cell can never disagree with the address the Studio itself emits.

import { PRODUCTION_VIEW_LABELS, type Place, type ProductionView } from '@/lib/os/progress';
import { placeHref } from '@/lib/os/place-href';

export interface MapPlace {
  id: string;
  label: string;
  place: Place;
  /** Extra words type-to-filter matches (the name people say, not the label). */
  aliases?: string;
}

export interface MapColumn {
  id: string;
  label: string;
  places: MapPlace[];
}

const studio = (tab: 'overview' | 'story' | 'library' | 'production' | 'post' | 'share', extra: { view?: ProductionView; section?: 'characters' | 'scenes' | 'breakdown' | 'boards' | 'sound' | 'pitch' | 'promos' | 'pipeline' | 'review' } = {}): Place =>
  ({ kind: 'studio', tab, ...extra });
const view = (v: ProductionView): MapPlace => ({ id: v, label: PRODUCTION_VIEW_LABELS[v], place: studio('production', { view: v }) });

/** The columns, left to right in the order of the job. Fixed forever: muscle memory is the point. */
export const MAP_COLUMNS: readonly MapColumn[] = [
  {
    id: 'project', label: 'Project', places: [
      { id: 'overview', label: 'Home', place: studio('overview'), aliases: 'overview' },
      { id: 'hub', label: 'Hub', place: { kind: 'hub' }, aliases: 'project page home' },
      { id: 'lounge', label: 'Lounge', place: { kind: 'path', path: '/lounge' }, aliases: 'chat messages people' },
      { id: 'share', label: 'Share links', place: studio('share'), aliases: 'release invite' },
    ],
  },
  {
    id: 'write', label: 'Write', places: [
      { id: 'script', label: 'Script', place: { kind: 'path', path: '/editor' }, aliases: 'scriptos editor write pages' },
      { id: 'story', label: PRODUCTION_VIEW_LABELS.story, place: studio('story', { view: 'story' }), aliases: 'beats outline treatment' },
      { id: 'characters', label: 'Characters', place: studio('story', { section: 'characters' }), aliases: 'character bible cast people who' },
      { id: 'scenes', label: 'Scenes', place: studio('story', { section: 'scenes' }) },
      { id: 'world', label: PRODUCTION_VIEW_LABELS.world, place: studio('story', { view: 'world' }), aliases: 'canon lore' },
      view('revisions'),
      view('director'),
    ],
  },
  {
    id: 'library', label: 'Library', places: [
      { id: 'references', label: 'References', place: studio('library'), aliases: 'inspiration media' },
      { id: 'boards', label: 'Mood boards', place: studio('library', { section: 'boards' }) },
      { id: 'soundtrack', label: 'Sound', place: studio('library', { section: 'sound' }), aliases: 'music spotify soundtrack' },
      { id: 'pitch', label: 'Pitch', place: studio('library', { section: 'pitch' }), aliases: 'deck lookbook' },
      { id: 'promos', label: 'Promos', place: studio('library', { section: 'promos' }) },
    ],
  },
  {
    id: 'prep-plan', label: 'Prep · plan', places: [{ ...view('breakdown'), aliases: 'elements tags' }, view('readiness'), view('continuity'), view('shots'), view('schedule'), view('dood')] },
  {
    id: 'prep-places', label: 'Places & people', places: [view('locations'), view('scout'), view('permit'), view('cast'), view('crew'), view('rehearsal')] },
  {
    id: 'prep-departments', label: 'Departments', places: [view('props'), view('costume'), view('makeup'), view('extras'), view('gear')] },
  {
    id: 'shoot-day', label: 'Shoot · day', places: [view('onset'), view('weather'), view('catering'), view('transport'), view('safety')] },
  {
    id: 'shoot-logs', label: 'Shoot · logs', places: [view('scriptsup'), view('camera'), view('sound'), view('mediaoffload'), view('stills'), view('reports')] },
  {
    id: 'office', label: 'Office', places: [view('money'), view('po'), view('claims'), view('risk'), view('paperwork'), view('comms')] },
  {
    id: 'post', label: 'Post', places: [
      { id: 'review', label: 'Cut review', place: studio('post', { section: 'review' }), aliases: 'cut notes dailies' },
      { id: 'paper', label: 'Paper edit', place: { kind: 'path', path: '/studio?tab=post&section=paper' } },
      { id: 'pipeline', label: 'Finishing path', place: studio('post', { section: 'pipeline' }), aliases: 'deliverables delivery' },
      view('editorial'), view('spotting'), view('cues'), view('vfx'), view('colour'), view('titles'),
    ],
  },
];

export const MAP_PLACES: readonly MapPlace[] = MAP_COLUMNS.flatMap((c) => c.places);
const BY_ID = new Map(MAP_PLACES.map((p) => [p.id, p]));
export const mapPlace = (id: string): MapPlace | null => BY_ID.get(id) ?? null;

/** Where a cell goes. Hub needs the project; everything else is project-relative already. */
export function placeCellHref(p: MapPlace, projectId: string | null): string {
  if (p.place.kind === 'hub') return projectId ? placeHref(p.place, projectId) : '/projects';
  return placeHref(p.place, projectId ?? '');
}

/**
 * Which cell the person is standing in, from the address alone. Null off the
 * map (home, jobs, settings…): the Map still opens, nothing is lit.
 */
export function currentPlaceId(pathname: string, search: string): string | null {
  if (pathname === '/editor') return 'script';
  if (pathname === '/lounge') return 'lounge';
  if (/^\/projects\/[^/]+$/.test(pathname)) return 'hub';
  if (pathname !== '/studio') return null;
  const q = new URLSearchParams(search);
  const tab = q.get('tab') ?? 'overview';
  const section = q.get('section');
  const v = q.get('view');
  if (tab === 'story') {
    if (section === 'characters' || section === 'scenes' || section === 'breakdown') return section; // breakdown: an address from Dec 10–12
    return v === 'world' ? 'world' : 'story';
  }
  if (tab === 'library') return section === 'sound' ? 'soundtrack' : section && BY_ID.has(section) ? section : 'references';
  if (tab === 'post') {
    if (v && BY_ID.has(v)) return v;
    return section === 'pipeline' ? 'pipeline' : section === 'paper' ? 'paper' : 'review';
  }
  if (tab === 'production') {
    if (!v) return 'readiness';
    if (v === 'breakdown') return 'breakdown';
    if (v === 'wrap') return 'reports';
    return BY_ID.has(v) ? v : null;
  }
  if (tab === 'scenes') return 'scenes';
  if (tab === 'pitch' || tab === 'promos') return tab;
  return BY_ID.has(tab) ? tab : 'overview';
}

/** Pipeline neighbours: where the work goes next (and came from). Glow only — never relocation. */
export const ADJACENT: Readonly<Record<string, readonly string[]>> = {
  script: ['breakdown', 'scenes', 'story'],
  breakdown: ['script', 'schedule', 'money', 'cast'],
  scenes: ['script', 'breakdown'],
  story: ['script', 'characters', 'world', 'boards'],
  characters: ['story', 'scenes', 'cast', 'world'],
  world: ['story', 'references'],
  boards: ['pitch', 'references'],
  pitch: ['boards', 'share'],
  soundtrack: ['script', 'cues'],
  schedule: ['breakdown', 'dood', 'onset', 'money'],
  money: ['schedule', 'po', 'paperwork'],
  cast: ['characters', 'breakdown', 'crew', 'rehearsal'],
  crew: ['cast', 'comms'],
  locations: ['scout', 'permit', 'schedule'],
  onset: ['schedule', 'scriptsup', 'reports'],
  reports: ['onset', 'editorial'],
  editorial: ['review', 'spotting'],
  review: ['editorial', 'paper', 'pipeline'],
  spotting: ['cues', 'soundtrack'],
  cues: ['spotting', 'colour'],
  colour: ['titles', 'pipeline'],
  overview: ['hub', 'readiness'],
  hub: ['overview', 'lounge'],
};

// ── Recency: the bounce ring. Its own labelled strip, never the homes. ──────
export const MRU_KEY = 'mc_place_mru';
export const MRU_MAX = 8;

export function pushMru(list: readonly string[], id: string, max = MRU_MAX): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, max);
}

export function readMru(storage?: Pick<Storage, 'getItem'>): string[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const parsed: unknown = store ? JSON.parse(store.getItem(MRU_KEY) ?? '[]') : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && BY_ID.has(x)).slice(0, MRU_MAX);
  } catch {
    return [];
  }
}

export function recordPlace(id: string, storage?: Pick<Storage, 'getItem' | 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store || !BY_ID.has(id)) return;
    const prev = readMru(store);
    if (prev[0] === id) return;
    store.setItem(MRU_KEY, JSON.stringify(pushMru(prev, id)));
  } catch {
    /* device storage unavailable: the bounce just will not persist */
  }
}

/** The bounce target: the last place that is not where you are. */
export function previousPlace(mru: readonly string[], current: string | null): string | null {
  return mru.find((id) => id !== current) ?? null;
}

/** Type-to-filter: matches stay lit, the rest dim in place. Empty query matches everything. */
export function placeMatches(p: MapPlace, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return p.label.toLowerCase().includes(q) || (p.aliases ?? '').includes(q) || p.id.includes(q);
}

/**
 * Stage-weighted glow (Run D D7): the columns where the work actually is at
 * this lifecycle stage glow beside adjacency — an idea glows Write/Library,
 * a shoot glows Shoot/Logs. Glow only; homes never move. Stage ids are
 * lib/os/lifecycle.ts's; unknown stages glow nothing.
 */
const STAGE_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  spark: ['write', 'library'],
  shaping: ['write', 'library'],
  writing: ['write'],
  prep: ['prep-plan', 'prep-places', 'prep-departments', 'office'],
  shoot: ['shoot-day', 'shoot-logs'],
  post: ['post'],
  finishing: ['post'],
};
const STAGE_PLACES: Readonly<Record<string, readonly string[]>> = {
  release: ['share', 'pitch', 'promos', 'hub', 'overview'],
  selling: ['share', 'pitch', 'promos', 'hub', 'overview'],
};
export function stageGlow(stage: string | null | undefined): ReadonlySet<string> {
  if (!stage) return new Set();
  const cols = new Set(STAGE_COLUMNS[stage] ?? []);
  const ids = MAP_COLUMNS.filter((c) => cols.has(c.id)).flatMap((c) => c.places.map((p) => p.id));
  return new Set([...ids, ...(STAGE_PLACES[stage] ?? [])]);
}
