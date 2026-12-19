import {
  isPostView,
  POST_VIEWS,
  PRODUCTION_GROUPS,
  PRODUCTION_VIEW_GROUP,
  PRODUCTION_VIEW_LABELS,
  type ProductionGroup,
  type ProductionView,
  type StudioSection,
  type StudioTab,
} from '@/lib/os/progress';
import type { LibrarySection, StudioAddress } from '@/lib/os/studio-tabs';

/**
 * The Studio's seven sections and its Office drawer (owner, 2026-12-12,
 * "Ok on ur plan": the Studio follows the work, Home → Write → Library → Prep
 * → Shoot → Post → Release, with the business tools in an Office drawer).
 *
 * A section is a layer over the Studio's address, not a new address: the tab,
 * view and section ids stay the storage format (every link, split layout,
 * notification, milestone and test names them), and this file says which
 * section an address is in and which tools a section holds. Prep, Shoot and
 * Office are the Production tools grouped by the job; Release is sharing plus
 * the promos; Write is the story, its characters and scenes, the world, the
 * revisions and the director's notebook.
 */
export type StudioSectionId = 'home' | 'write' | 'library' | 'prep' | 'shoot' | 'post' | 'release' | 'office';

export const STUDIO_SECTION_IDS: readonly StudioSectionId[] = ['home', 'write', 'library', 'prep', 'shoot', 'post', 'release', 'office'];

export const STUDIO_SECTION_LABELS: Record<StudioSectionId, string> = {
  home: 'Home',
  write: 'Write',
  library: 'Library',
  prep: 'Prep',
  shoot: 'Shoot',
  post: 'Post',
  release: 'Release',
  office: 'Office',
};

/** One line under a section, for people who have not met the word yet. */
export const STUDIO_SECTION_PURPOSE: Record<StudioSectionId, string> = {
  home: 'Where the project stands and what to do next.',
  write: 'The story, its characters and scenes, and the world it obeys.',
  library: 'The material: references, boards, sound and the pitch.',
  prep: 'The breakdown, the plan, places and people, and the departments.',
  shoot: 'The day itself, and the logs it leaves.',
  post: 'The cut, its review and the finishing path.',
  release: 'Share links and the promos.',
  office: 'Money, paperwork and the business, the whole way through.',
};

/** Which section each Production group belongs to. The post tools open in Post. */
const GROUP_SECTION: Record<ProductionGroup, StudioSectionId> = {
  'Story & planning': 'write',
  'Prep · plan': 'prep',
  'Prep · places & people': 'prep',
  'Prep · departments': 'prep',
  'Shoot · the day': 'shoot',
  'Shoot · logs': 'shoot',
  'After the shoot': 'post',
  Office: 'office',
};

/** The Production groups a section lists, in the order of the job. */
export function sectionGroups(id: StudioSectionId): ProductionGroup[] {
  return PRODUCTION_GROUPS.filter((g) => GROUP_SECTION[g] === id);
}

/** The section a Production view lives in. */
export function sectionOfView(view: ProductionView): StudioSectionId {
  return GROUP_SECTION[PRODUCTION_VIEW_GROUP[view]];
}

/** The section an address is in. A Production address with no view opens on Readiness, so it is Prep. */
export function studioSectionOf(address: Pick<StudioAddress, 'tab' | 'view' | 'section'>): StudioSectionId {
  switch (address.tab) {
    case 'overview': return 'home';
    case 'story': return 'write';
    case 'library': return address.section === 'promos' ? 'release' : 'library';
    case 'post': return 'post';
    case 'share': return 'release';
    case 'production': return address.section === 'print' ? 'office' : address.view ? sectionOfView(address.view) : 'prep';
  }
}

/** A tool a section lists: its name, where it opens, and the group it is filed under (Prep, Shoot). */
export interface SectionTool {
  key: string;
  label: string;
  tab: StudioTab;
  view?: ProductionView;
  section?: StudioSection;
  group?: string;
}

const productionTool = (view: ProductionView, group?: string): SectionTool => ({
  key: `production:${view}`, label: PRODUCTION_VIEW_LABELS[view], tab: 'production', view, group,
});

/**
 * The tools of the open section, in the order of the work. The Library's and Release's depend on what the project shows;
 * with a pack shape, only the tools the pack shows, under the pack's own names for them.
 */
export function sectionTools(id: StudioSectionId, opts: { library?: readonly LibrarySection[]; shape?: PackShape | null } = {}): SectionTool[] {
  const all = allSectionTools(id, opts.library);
  const shape = opts.shape;
  if (!shape) return all;
  return all.filter((t) => shapeShows(shape, t.key)).map((t) => (shape.words.tools[t.key] ? { ...t, label: shape.words.tools[t.key] } : t));
}

function allSectionTools(id: StudioSectionId, libraryShown?: readonly LibrarySection[]): SectionTool[] {
  const library = libraryShown ?? ['references', 'find', 'boards', 'sound', 'pitch', 'promos'];
  switch (id) {
    case 'home': return [];
    case 'write': return [
      { key: 'story', label: PRODUCTION_VIEW_LABELS.story, tab: 'story', view: 'story' },
      { key: 'characters', label: 'Characters', tab: 'story', section: 'characters' },
      { key: 'scenes', label: 'Scenes', tab: 'story', section: 'scenes' },
      { key: 'world', label: PRODUCTION_VIEW_LABELS.world, tab: 'story', view: 'world' },
      productionTool('revisions'),
      productionTool('director'),
    ];
    case 'library': return library.filter((s) => s !== 'promos').map((s) => ({
      key: `library:${s}`,
      label: LIBRARY_LABELS[s],
      tab: 'library' as const,
      ...(s === 'references' ? {} : { section: s as StudioSection }),
    }));
    case 'prep':
    case 'shoot':
    case 'office': {
      const groups = sectionGroups(id);
      const printSuite: SectionTool[] = id === 'office'
        ? [{ key: 'office:print', label: 'Print suite', tab: 'production', section: 'print' }]
        : [];
      // Wrap reports are written in the daily Production reports (the view redirects there), so the list leaves it out.
      return [...(Object.keys(PRODUCTION_VIEW_GROUP) as ProductionView[])
        .filter((v) => groups.includes(PRODUCTION_VIEW_GROUP[v]) && v !== 'wrap')
        .sort((a, b) => groups.indexOf(PRODUCTION_VIEW_GROUP[a]) - groups.indexOf(PRODUCTION_VIEW_GROUP[b]))
        .map((v) => productionTool(v, id === 'office' ? undefined : groupLabel(PRODUCTION_VIEW_GROUP[v]))),
        ...printSuite];
    }
    case 'post': return [
      { key: 'post:review', label: 'Cut review', tab: 'post', section: 'review' },
      { key: 'post:paper', label: 'Paper edit', tab: 'post', section: 'paper' },
      { key: 'post:pipeline', label: 'Finishing path', tab: 'post', section: 'pipeline' },
      ...POST_VIEWS.map((v) => ({ key: `post:${v}`, label: PRODUCTION_VIEW_LABELS[v], tab: 'post' as const, view: v })),
    ];
    case 'release': return [
      { key: 'share', label: 'Share links', tab: 'share' },
      ...(library.includes('promos') ? [{ key: 'library:promos', label: 'Promos', tab: 'library' as const, section: 'promos' as const }] : []),
    ];
  }
}

const LIBRARY_LABELS: Record<LibrarySection, string> = {
  references: 'References',
  find: 'Find',
  boards: 'Mood boards',
  sound: 'Sound',
  pitch: 'Pitch',
  promos: 'Promos',
};

/** "Prep · places & people" reads "Places & people" under Prep. */
function groupLabel(group: ProductionGroup): string {
  const part = group.split(' · ')[1] ?? group;
  return part.charAt(0).toUpperCase() + part.slice(1);
}

/**
 * Where a section opens when it is chosen: its first tool (Prep opens on Readiness, the page that says what is ready). With a
 * pack shape that hides that tool, the section's first tool the pack shows.
 */
export function sectionHome(id: StudioSectionId, shape?: PackShape | null): { tab: StudioTab; view?: ProductionView; section?: StudioSection } {
  const home = defaultSectionHome(id);
  if (!shape || id === 'home') return home;
  const tools = sectionTools(id, { shape });
  if (!tools.length || openSectionTool(tools, { tab: home.tab, view: home.view ?? null, section: home.section ?? null })) return home;
  const first = tools[0];
  return { tab: first.tab, ...(first.view ? { view: first.view } : {}), ...(first.section ? { section: first.section } : {}) };
}

function defaultSectionHome(id: StudioSectionId): { tab: StudioTab; view?: ProductionView; section?: StudioSection } {
  switch (id) {
    case 'home': return { tab: 'overview' };
    case 'write': return { tab: 'story' };
    case 'library': return { tab: 'library' };
    case 'prep': return { tab: 'production', view: 'readiness' };
    case 'shoot': return { tab: 'production', view: 'onset' };
    case 'post': return { tab: 'post' };
    case 'release': return { tab: 'share' };
    case 'office': return { tab: 'production', view: 'money' };
  }
}

/** Which of the section's tools is open: the one whose address matches the open one. */
export function openSectionTool(tools: readonly SectionTool[], address: Pick<StudioAddress, 'tab' | 'view' | 'section'>): SectionTool | null {
  // Production with no view opens on Readiness; Story with no view or section is the story itself;
  // Post with neither opens on cut review.
  const view = address.tab === 'production' ? (address.view ?? 'readiness')
    : address.tab === 'story' && !address.section ? (address.view ?? 'story')
    : address.view;
  const section = address.tab === 'post' && !view ? (address.section ?? 'review') : address.section;
  // The print suite is a section on the Production tab, not a view.
  if (address.tab === 'production' && section === 'print') {
    return tools.find((t) => t.tab === 'production' && t.section === 'print') ?? null;
  }
  return tools.find((t) => t.tab === address.tab && (t.view ?? null) === (view ?? null) && (t.section ?? null) === (section ?? null)) ?? null;
}

/**
 * The sections a project shows. A notes project (a format with no phases)
 * keeps Home, Library and Release, the same as the tabs it keeps. With a pack
 * shape, a section shows only when the pack shows at least one of its tools.
 */
export function visibleStudioSections(tabs: readonly StudioTab[], opts: { library?: readonly LibrarySection[]; shape?: PackShape | null } = {}): StudioSectionId[] {
  const has = (t: StudioTab) => tabs.includes(t);
  const shape = opts.shape;
  return STUDIO_SECTION_IDS.filter((id) => !shape || id === 'home' || sectionTools(id, opts).length > 0).filter((id) => {
    switch (id) {
      case 'home': return has('overview');
      case 'write': return has('story');
      case 'library': return has('library');
      case 'prep':
      case 'shoot':
      case 'office': return has('production');
      case 'post': return has('post');
      case 'release': return has('share');
    }
  });
}

/*
 * Pack shapes (creative core, workstream B; owner, 2026-12-19: the Cavern is the creative space for any kind of project, film
 * the richest pack). A format (public.project_formats) says which layers it takes, which tools it shows and what it calls its
 * sections and tools. Ids never change: the shape only filters and renames, so every link, split layout and milestone keeps
 * working, and a format with the defaults (every film format) renders exactly as before.
 *
 * - core: every project (Home, the Library, Release, the money and paperwork, the finishing path, script revisions)
 * - story: characters, scenes, the world and the story itself (film, books, games, fiction podcasts)
 * - production: anything shot on a set (the breakdown, the schedule, call sheets, the departments, the day, the cut's review)
 *
 * Stage words are not here: they stay in `phase_labels`, their home since the formats table began.
 */
export type PackLayer = 'core' | 'story' | 'production';
export const PACK_LAYERS: readonly PackLayer[] = ['core', 'story', 'production'];

export interface PackWords {
  /** What the pack calls a section (Post is "Edit" for a podcast). */
  sections: Partial<Record<StudioSectionId, string>>;
  /** What the pack calls a tool, by its key (`production:schedule` is "Recording sessions"). */
  tools: Record<string, string>;
}

export interface PackShape {
  layers: PackLayer[];
  /** Empty: every tool of its layers. Otherwise exactly these tool keys, which may borrow a tool from another layer. */
  tools: string[];
  words: PackWords;
}

/** Today's Studio: every layer, every tool, the standard words. A project whose format is unknown or not loaded yet gets it. */
export const FULL_SHAPE: PackShape = { layers: [...PACK_LAYERS], tools: [], words: { sections: {}, tools: {} } };

/** The layer a tool belongs to, by its key. */
export function toolLayer(key: string): PackLayer {
  if (key === 'story' || key === 'characters' || key === 'scenes' || key === 'world') return 'story';
  if (key.startsWith('library:') || key === 'share' || key === 'office:print' || key === 'post:pipeline') return 'core';
  if (key.startsWith('production:')) return CORE_VIEWS.has(key.slice('production:'.length)) ? 'core' : 'production';
  return 'production';
}

/** Production views every project uses: script revisions and the business tools. */
const CORE_VIEWS = new Set<string>(['revisions', 'money', 'paperwork', 'po', 'comms']);

/** Every tool a section can list, by key, in section order: what a pack's `tools` may name. */
export const PACK_TOOL_KEYS: readonly string[] = STUDIO_SECTION_IDS.flatMap((id) => allSectionTools(id).map((t) => t.key));
const TOOL_KEY_SET = new Set(PACK_TOOL_KEYS);

/** Every tool a section can list, with its standard name and section, for the pack editor. */
export function packToolList(): Array<{ key: string; label: string; section: StudioSectionId; layer: PackLayer }> {
  return STUDIO_SECTION_IDS.flatMap((id) => allSectionTools(id).map((t) => ({ key: t.key, label: t.label, section: id, layer: toolLayer(t.key) })));
}

/** Does the pack show this tool? */
export function shapeShows(shape: PackShape, key: string): boolean {
  return shape.tools.length ? shape.tools.includes(key) : shape.layers.includes(toolLayer(key));
}

/** The key a Production view is listed under (the story and the world in Write, the post tools in Post). */
export function viewToolKey(view: ProductionView): string {
  if (view === 'story' || view === 'world') return view;
  return isPostView(view) ? `post:${view}` : `production:${view}`;
}

/** What the pack calls a section. */
export function sectionLabel(id: StudioSectionId, shape?: PackShape | null): string {
  return shape?.words.sections[id] ?? STUDIO_SECTION_LABELS[id];
}

/** What the pack calls a tool, or its standard name. */
export function toolLabel(key: string, fallback: string, shape?: PackShape | null): string {
  return shape?.words.tools[key] ?? fallback;
}

const WORD_MAX = 30;
const cleanWord = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, WORD_MAX) : '');

/** A row's `layers`, `tools` and `words`, read tolerantly: anything malformed is dropped, a missing column means the default. */
export function toPackShape(row: { layers?: unknown; tools?: unknown; words?: unknown } | null | undefined): PackShape {
  if (!row) return FULL_SHAPE;
  const layers = Array.isArray(row.layers)
    ? PACK_LAYERS.filter((l) => l === 'core' || (row.layers as unknown[]).includes(l))
    : [...PACK_LAYERS];
  const tools = Array.isArray(row.tools) ? PACK_TOOL_KEYS.filter((k) => (row.tools as unknown[]).includes(k)) : [];
  const raw = row.words && typeof row.words === 'object' ? (row.words as { sections?: unknown; tools?: unknown }) : {};
  const sections: PackWords['sections'] = {};
  if (raw.sections && typeof raw.sections === 'object') {
    for (const id of STUDIO_SECTION_IDS) {
      const w = cleanWord((raw.sections as Record<string, unknown>)[id]);
      if (w) sections[id] = w;
    }
  }
  const toolWords: PackWords['tools'] = {};
  if (raw.tools && typeof raw.tools === 'object') {
    for (const [k, v] of Object.entries(raw.tools as Record<string, unknown>)) {
      const w = cleanWord(v);
      if (w && TOOL_KEY_SET.has(k)) toolWords[k] = w;
    }
  }
  return { layers, tools, words: { sections, tools: toolWords } };
}

/** The shape as the table stores it (for the pack editor's save). */
export function packShapeRow(shape: PackShape): { layers: PackLayer[]; tools: string[]; words: { sections: PackWords['sections']; tools: PackWords['tools'] } } {
  return { layers: shape.layers, tools: shape.tools, words: { sections: shape.words.sections, tools: shape.words.tools } };
}

/**
 * The shape of a project with a main pack and companions (packs compose, `lib/os/packs.ts`): it shows what any of its packs
 * shows, so a music video that adds Film as a companion gets the call sheets. The main pack's words win; a companion names only
 * what the main pack leaves unnamed.
 */
export function composeShape(main: PackShape | null, companions: readonly PackShape[] = []): PackShape {
  if (!main) return FULL_SHAPE;
  if (!companions.length) return main;
  const all = [main, ...companions];
  const layers = PACK_LAYERS.filter((l) => all.some((s) => s.layers.includes(l)));
  const tools = all.every((s) => !s.tools.length) ? [] : PACK_TOOL_KEYS.filter((k) => all.some((s) => shapeShows(s, k)));
  const sections = Object.assign({}, ...companions.slice().reverse().map((c) => c.words.sections), main.words.sections) as PackWords['sections'];
  const toolWords = Object.assign({}, ...companions.slice().reverse().map((c) => c.words.tools), main.words.tools) as PackWords['tools'];
  return { layers, tools, words: { sections, tools: toolWords } };
}
