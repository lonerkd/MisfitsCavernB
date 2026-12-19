import {
  isPostView,
  isStoryView,
  PRODUCTION_VIEWS,
  type ProductionView,
  type ProjectProgress,
  type StudioSection,
  type StudioTab,
} from '@/lib/os/progress';

/** The Studio tabs, in order (owner, 2026-12-10: six tabs; the rest are sections inside Story and Library). */
export const STUDIO_TAB_IDS: readonly StudioTab[] = ['overview', 'story', 'library', 'production', 'post', 'share'];

/** What a notes-and-storage project (a format with no phases) keeps: its material, and sharing. */
const NOTES_TABS: ReadonlySet<StudioTab> = new Set<StudioTab>(['overview', 'library', 'share']);

/**
 * The Studio tabs a project shows. Keyed on whether the project's format has
 * phases, never on the format's name: a project with no phases keeps only the
 * notes tabs; every other project (and one whose progress has not loaded yet)
 * keeps all six. (Promos used to hide here with the distribution module; it is
 * a Library section now and hides there — see librarySections.)
 */
export function visibleStudioTabs(progress: Pick<ProjectProgress, 'phased'> | null): StudioTab[] {
  if (progress && progress.phased === false) return STUDIO_TAB_IDS.filter((t) => NOTES_TABS.has(t));
  return [...STUDIO_TAB_IDS];
}

/** The sections of the Library a project shows, in order. References is the section with no `?section=`. */
export type LibrarySection = 'references' | 'find' | 'boards' | 'sound' | 'pitch' | 'promos';

/**
 * Library is the project's material layer: references, finding more (film
 * stills and openly-licensed images, a section since 2026-12-12: it used to be
 * a pop-up), mood boards, sound, pitch and promos. A notes project keeps
 * references, find, boards and sound (the
 * notes project is storage + Spotify by design); pitch needs phases, and
 * promos also needs the distribution module (the old tab's rule, moved).
 * Sound carries no phase lock, like the page it folded in from.
 */
export function librarySections(
  progress: Pick<ProjectProgress, 'phased'> | null,
  opts: { distribution?: boolean } = {},
): LibrarySection[] {
  if (progress && progress.phased === false) return ['references', 'find', 'boards', 'sound'];
  const distribution = opts.distribution ?? true;
  return distribution
    ? ['references', 'find', 'boards', 'sound', 'pitch', 'promos']
    : ['references', 'find', 'boards', 'sound', 'pitch'];
}

/** The tab a link lands on: the one asked for if it is shown, else the Overview. */
export function resolveStudioTab(asked: string | null | undefined, visible: readonly StudioTab[]): StudioTab {
  return asked && (visible as readonly string[]).includes(asked) ? (asked as StudioTab) : 'overview';
}

/** A Studio address, resolved: which tab, which Production/Post/Story view, which section. */
export interface StudioAddress {
  tab: StudioTab;
  view: ProductionView | null;
  section: StudioSection | null;
}

const SECTIONS_BY_TAB: Partial<Record<StudioTab, readonly StudioSection[]>> = {
  story: ['characters', 'scenes'],
  library: ['find', 'boards', 'sound', 'pitch', 'promos'],
  post: ['pipeline', 'review', 'paper'],
  // The print suite hub lives in the Office drawer, on the Production tab.
  production: ['print'],
};

/**
 * The address a Studio link means, including every address the suite used to
 * emit. Before 2026-12-10 scenes, pitch and promos were tabs of their own and
 * the breakdown opened in Production; those links (bookmarks, notifications,
 * split layouts, search hits) land on the section that holds the work now,
 * and the Studio rewrites the address to say so. Unknown tabs land on the
 * Overview; a section that does not belong to its tab is dropped.
 */
export function resolveStudioAddress(
  tab: string | null | undefined,
  view: string | null | undefined,
  section: string | null | undefined,
): StudioAddress {
  const v = view && (PRODUCTION_VIEWS as readonly string[]).includes(view) ? (view as ProductionView) : null;
  // The old tabs, now sections.
  if (tab === 'scenes') return { tab: 'story', view: null, section: 'scenes' };
  if (tab === 'pitch') return { tab: 'library', view: null, section: 'pitch' };
  if (tab === 'promos') return { tab: 'library', view: null, section: 'promos' };
  // The breakdown is Prep's first tool (owner, 2026-12-12); a link from the
  // days it was a Story section (?tab=story&section=breakdown) lands there.
  if ((v === 'breakdown' && (tab === 'production' || tab === 'story' || !tab)) || (tab === 'story' && section === 'breakdown')) {
    return { tab: 'production', view: 'breakdown', section: null };
  }
  // The Library's boards used to be a ?view= switch.
  if (tab === 'library' && view === 'boards') return { tab: 'library', view: null, section: 'boards' };

  const t: StudioTab = tab && (STUDIO_TAB_IDS as readonly string[]).includes(tab) ? (tab as StudioTab) : 'overview';
  // Tools open in their home tab (the post tools in Post, the story and world in Story).
  if ((t === 'production' || t === 'post' || t === 'story') && isPostView(v)) return { tab: 'post', view: v, section: null };
  if ((t === 'production' || t === 'post' || t === 'story') && isStoryView(v)) {
    // A characters/scenes section asked for beside a story view wins: it is the more specific address.
    if (section === 'characters' || section === 'scenes') return { tab: 'story', view: null, section };
    return { tab: 'story', view: v, section: null };
  }
  const allowed = SECTIONS_BY_TAB[t] ?? [];
  const s = section && (allowed as readonly string[]).includes(section) ? (section as StudioSection) : null;
  return { tab: t, view: t === 'production' || t === 'post' || t === 'story' ? v : null, section: s };
}

/**
 * What a Studio link's `?project=` asks for, once the project list is known:
 * open that project, or nothing (an unknown id is a no-op). Either way the
 * param is stripped after it is read, so a later picker choice is never
 * reverted by a reload of the same address. While the list is still loading
 * the answer is to wait — the project may simply not have arrived yet.
 */
export function resolveProjectParam(
  param: string | null | undefined,
  projectIds: readonly string[],
  activeId: string | null | undefined,
  loading: boolean,
): { apply: string | null; strip: boolean } {
  if (!param) return { apply: null, strip: false };
  if (param === activeId) return { apply: null, strip: true };
  if (projectIds.includes(param)) return { apply: param, strip: true };
  return loading ? { apply: null, strip: false } : { apply: null, strip: true };
}
