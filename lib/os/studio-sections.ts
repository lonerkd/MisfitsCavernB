import {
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

/** The tools of the open section, in the order of the work. The Library's and Release's depend on what the project shows. */
export function sectionTools(id: StudioSectionId, opts: { library?: readonly LibrarySection[] } = {}): SectionTool[] {
  const library = opts.library ?? ['references', 'find', 'boards', 'sound', 'pitch', 'promos'];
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

/** Where a section opens when it is chosen: its first tool (Prep opens on Readiness, the page that says what is ready). */
export function sectionHome(id: StudioSectionId): { tab: StudioTab; view?: ProductionView; section?: StudioSection } {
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
 * keeps Home, Library and Release, the same as the tabs it keeps.
 */
export function visibleStudioSections(tabs: readonly StudioTab[]): StudioSectionId[] {
  const has = (t: StudioTab) => tabs.includes(t);
  return STUDIO_SECTION_IDS.filter((id) => {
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
