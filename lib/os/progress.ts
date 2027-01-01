// ── The phase engine ─────────────────────────────────────────────
// A project is built up like Lego: each phase brings the tools that are
// useful at that point, and milestones — read from the project's real data,
// never ticked by hand — show what's done and what comes next. Tools unlock
// when the project reaches their phase, or earlier once the work they hold
// has started (a cut added during the shoot opens cut review). Owners can
// open everything at once in project settings.

import { type Phase, type FormatRules, phasesFor, mapStatusToPhase, phaseIndexIn, toFormatRules } from './phases';
import { evaluate, factsOf, progressOf, type Fact } from './rules/condition';
import { MILESTONE_RULES, type MilestoneRule } from './rules/milestones';
import { finishSteps, nextStep, toFinishSignals, type FinishSignal } from './finish';
import type { Answers } from '../brief/core';

/** Items counted by kind, then by Status. */
export type ItemTally = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** Counts from `project_progress(project)` — what the caller can see. */
export interface ProjectSignals {
  status: string | null;
  project_type: string | null;
  /** The project's format rules (phase names, skipped phases and milestones). */
  format: FormatRules | null;
  visibility: string | null;
  /** The owner opened every tool (project settings). */
  unlock_all: boolean;
  logline: boolean;
  scripts: number;
  characters: number;
  scenes: number;
  scenes_wrapped: number;
  /** Scenes the team has table-read (a read time was saved). */
  scenes_read: number;
  /** The paperwork list: every row, the done ones, and the ones still needed or pending. */
  documents: number;
  documents_done: number;
  documents_open: number;
  beats: number;
  media: number;
  media_shared: number;
  crew: number;
  /** Crew who have confirmed (an invitation is not a crew member). */
  crew_confirmed: number;
  /** How many crew roles the format asks a project to confirm, how many of them a confirmed crew member holds, and the ones still open (`project_formats.required_roles`). */
  crew_roles_required: number;
  crew_roles_filled: number;
  crew_roles_missing: string[];
  castings: number;
  /** Characters who are in at least one scene, and how many of them have a casting (by id). */
  cast_roles: number;
  cast_roles_cast: number;
  shots: number;
  call_sheets: number;
  /** Call sheets actually issued (not only dated). */
  call_sheets_issued: number;
  locations: number;
  locations_confirmed: number;
  /** Locations whose permit is still needed or applied for. */
  permits_open: number;
  /** The first and last dated shoot day (YYYY-MM-DD), if any. */
  shoot_start: string | null;
  shoot_end: string | null;
  breakdown_elements: number;
  /** Locked script revisions. */
  revisions: number;
  tasks: number;
  tasks_done: number;
  budget_lines: number;
  /** The owner has approved the budget (the Approve button on Money). */
  budget_approved: boolean;
  milestones: number;
  cuts: number;
  /** Cuts the owner has locked (a locked cut is frozen). */
  cuts_locked: number;
  post_notes: number;
  post_notes_open: number;
  stages: number;
  stages_done: number;
  deliverables: number;
  deliverables_done: number;
  /** The steps of the finishing path on this project (post items with a key), each with what still stands (lib/os/finish.ts). */
  finish: FinishSignal[];
  /** The brief's answers by question key (Project OS slice 3): what a rule's `answered`, `chose` and `atleast` read. Empty where the answers were not read. */
  answers: Answers;
  /** Companion formats the project carries (`settings.packs`, `lib/os/packs.ts`). Only where readSignals added them. */
  packs?: string[];
  campaigns: number;
  /** Mood boards on the project (folded in by readSignals, Run D D2). */
  boards: number;
  /** World entries: locations + lore + rules + timeline rows (folded in by readSignals). */
  world_entries: number;
  /** Pitch boards made from the project: linked portfolio rows with pages, not plain portfolio entries (folded in by readSignals). */
  pitch_boards: number;
  /** Open Jobs posts for this project (folded in by readSignals, Run D D3). */
  job_posts_open: number;
  /** Casting candidates on the project (folded in by readSignals). */
  casting_candidates: number;
  /** Campaigns live right now, and campaigns with a start date (folded in, Run D D4). */
  campaigns_live: number;
  campaigns_dated: number;
  /** Distribution deals signed, and pitched/offered (folded from settings, Run D D5). Counts only — parties stay owner-only. */
  deals_signed: number;
  deals_open: number;
  /** Festivals planned and accepted (folded from the tracker). */
  festivals_planned: number;
  festivals_accepted: number;
  /** The nearest selling deadline in words ("answer due in 5 days"), folded in; null when none is dated. */
  selling_deadline: string | null;
  festivals_submitted: number;
  portfolio: number;
  /** Open-kind items (episodes, guests, levels…): `project_items`. The state read carries it, not the progress count. */
  items: number;
  /**
   * The same items counted by kind, then by their Status field ('' when they have none): `{ track: { Mixed: 2, Demoed: 1 } }`.
   * What a pack's milestones read ("every track mastered", lib/os/rules/condition `items`). Folded in by readSignals for a pack that has them.
   */
  item_tally: ItemTally;
  /** Needs this project switched off (`settings.path`, lib/os/project-path.ts). */
  skip_needs: string[];
  /** Card offloads logged on set, and how many still wait for a checksum (read from the project's records, not the progress count). */
  offloads: number;
  offloads_pending: number;
  /** The viewer's own: issued call sheets they acknowledged, and timesheet rows they logged (read for the signed-in person). */
  my_sheets_seen: number;
  my_hours: number;
}

export const EMPTY_SIGNALS: ProjectSignals = {
  status: null, project_type: null, format: null, visibility: null, unlock_all: false, logline: false,
  scripts: 0, characters: 0, scenes: 0, scenes_wrapped: 0, scenes_read: 0, documents: 0, documents_done: 0, documents_open: 0, beats: 0, media: 0, media_shared: 0,
  crew: 0, crew_confirmed: 0, crew_roles_required: 0, crew_roles_filled: 0, crew_roles_missing: [], castings: 0, cast_roles: 0, cast_roles_cast: 0, shots: 0, call_sheets: 0, call_sheets_issued: 0, locations: 0, locations_confirmed: 0, permits_open: 0, shoot_start: null, shoot_end: null, breakdown_elements: 0, revisions: 0, tasks: 0, tasks_done: 0, budget_lines: 0, budget_approved: false, milestones: 0,
  cuts: 0, cuts_locked: 0, post_notes: 0, post_notes_open: 0, stages: 0, stages_done: 0, deliverables: 0, deliverables_done: 0, finish: [], answers: {}, packs: [],
  campaigns: 0, boards: 0, world_entries: 0, pitch_boards: 0, job_posts_open: 0, casting_candidates: 0, campaigns_live: 0, campaigns_dated: 0, deals_signed: 0, deals_open: 0, festivals_planned: 0, festivals_accepted: 0, selling_deadline: null, festivals_submitted: 0, portfolio: 0, items: 0, item_tally: {}, skip_needs: [], offloads: 0, offloads_pending: 0, my_sheets_seen: 0, my_hours: 0,
};

/** Where a milestone or tool is worked on. `hub` is the project page. */
export type Place =
  | { kind: 'hub'; anchor?: 'logline' | 'production' | 'brief' | 'guide' }
  | { kind: 'studio'; tab: StudioTab; view?: ProductionView; section?: StudioSection; anchor?: string }
  | { kind: 'path'; path: string };

/**
 * A part of a Studio tab a link can open on (`?section=`): Story's characters,
 * scenes (breakdown: old links only, it is a Production view again), Library's find, boards, sound, pitch and promos, Post's finishing path
 * or cut review. (Owner, 2026-12-10: six tabs — Overview, Story, Library,
 * Production, Post, Share — with the rest as sections; the old tab ids live
 * only at the URL boundary, lib/os/studio-tabs.ts.)
 */
export type StudioSection = 'characters' | 'scenes' | 'breakdown' | 'find' | 'boards' | 'sound' | 'pitch' | 'promos' | 'pipeline' | 'review' | 'paper' | 'print';
export type StudioTab = 'overview' | 'story' | 'library' | 'production' | 'post' | 'share';
/** Every Production view, in the order of the tab. The type is derived from this list, so a page that validates `?view=` can never disagree with it. */
export const PRODUCTION_VIEWS = ['story', 'breakdown', 'readiness', 'locations', 'money', 'paperwork', 'schedule', 'onset', 'crew', 'continuity', 'shots', 'reports', 'weather', 'transport', 'catering', 'safety', 'props', 'cast', 'comms', 'dood', 'gear', 'wrap', 'rehearsal', 'scout', 'revisions', 'director', 'risk', 'camera', 'sound', 'vfx', 'costume', 'permit', 'scriptsup', 'po', 'mediaoffload', 'makeup', 'stills', 'extras', 'editorial', 'claims', 'cues', 'spotting', 'colour', 'titles', 'world'] as const;
export type ProductionView = (typeof PRODUCTION_VIEWS)[number];
/**
 * Production's tools are grouped by the job's flow, not by kind of record: the story, then prep (the plan, places and people, the
 * departments), the shoot (the day, then its logs), after the shoot (what feeds post), and the office tools used the whole way through.
 * The same stages as a role's written workflow (lib/roles/workflows.ts). The tab's list and each tool's header eyebrow both read this.
 */
export const PRODUCTION_GROUPS = ['Story & planning', 'Prep · plan', 'Prep · places & people', 'Prep · departments', 'Shoot · the day', 'Shoot · logs', 'After the shoot', 'Office'] as const;
export type ProductionGroup = (typeof PRODUCTION_GROUPS)[number];
export const PRODUCTION_VIEW_GROUP: Record<ProductionView, ProductionGroup> = {
  story: 'Story & planning', world: 'Story & planning', revisions: 'Story & planning', director: 'Story & planning',
  breakdown: 'Prep · plan', readiness: 'Prep · plan', continuity: 'Prep · plan', shots: 'Prep · plan', schedule: 'Prep · plan', dood: 'Prep · plan',
  locations: 'Prep · places & people', scout: 'Prep · places & people', permit: 'Prep · places & people', cast: 'Prep · places & people', crew: 'Prep · places & people', rehearsal: 'Prep · places & people',
  props: 'Prep · departments', costume: 'Prep · departments', makeup: 'Prep · departments', extras: 'Prep · departments', gear: 'Prep · departments',
  onset: 'Shoot · the day', weather: 'Shoot · the day', catering: 'Shoot · the day', transport: 'Shoot · the day', safety: 'Shoot · the day',
  scriptsup: 'Shoot · logs', camera: 'Shoot · logs', sound: 'Shoot · logs', mediaoffload: 'Shoot · logs', stills: 'Shoot · logs', reports: 'Shoot · logs', wrap: 'Shoot · logs',
  editorial: 'After the shoot', spotting: 'After the shoot', cues: 'After the shoot', vfx: 'After the shoot', colour: 'After the shoot', titles: 'After the shoot',
  money: 'Office', po: 'Office', claims: 'Office', risk: 'Office', paperwork: 'Office', comms: 'Office',
};
/** What each Production view is called, in one place: the tab, a role's suite and Your day all use it. */
export const PRODUCTION_VIEW_LABELS: Record<ProductionView, string> = {
  story: 'Story',
  breakdown: 'Breakdown',
  readiness: 'Readiness',
  locations: 'Locations',
  world: 'World',
  props: 'Props',
  continuity: 'Continuity',
  money: 'Money',
  paperwork: 'Paperwork',
  schedule: 'Schedule',
  onset: 'On set',
  shots: 'Shot list',
  weather: 'Weather',
  catering: 'Catering',
  safety: 'Safety',
  transport: 'Transport',
  reports: 'Reports',
  makeup: 'Makeup / hair',
  editorial: 'Editorial handoff',
  claims: 'Insurance claims',
  cues: 'Music cues & licensing',
  spotting: 'Sound spotting',
  colour: 'Colour',
  titles: 'Titles and credits',
  extras: 'Extras',
  stills: 'Stills log',
  mediaoffload: 'Media offload',
  po: 'Purchase orders',
  scriptsup: 'Script sup',
  permit: 'Permits',
  costume: 'Costumes',
  vfx: 'VFX shots',
  sound: 'Sound report',
  camera: 'Camera report',
  risk: 'Risk register',
  director: 'Director notebook',
  revisions: 'Script revisions',
  scout: 'Location scouts',
  rehearsal: 'Rehearsals',
  wrap: 'Wrap reports',
  gear: 'Gear',
  dood: 'Day out of days',
  comms: 'Comms',
  cast: 'Cast',
  crew: 'Crew',
};

/**
 * The tools that feed post open in the Post tab, beside cut review and the finishing path, not in Production. They stay Production
 * views by id (a role's suite, its workflow, presence and print all name them that way); only where they open changed (2026-12-04).
 * An old link (`?tab=production&view=vfx`) still lands: the Studio reads it as the Post tab.
 */
export const POST_VIEWS = ['editorial', 'spotting', 'cues', 'vfx', 'colour', 'titles'] as const satisfies readonly ProductionView[];
export type PostToolView = (typeof POST_VIEWS)[number];
export function isPostView(v: string | null | undefined): v is PostToolView {
  return !!v && (POST_VIEWS as readonly string[]).includes(v);
}
/**
 * The story and its world open in a Studio tab of their own, beside the Library that holds their references (owner, 2026-12-04:
 * "their own"). Like the post tools they stay Production views by id; an old link (`?tab=production&view=world`) lands in Story.
 */
export const STORY_VIEWS = ['story', 'world'] as const satisfies readonly ProductionView[];
export type StoryToolView = (typeof STORY_VIEWS)[number];
export function isStoryView(v: string | null | undefined): v is StoryToolView {
  return !!v && (STORY_VIEWS as readonly string[]).includes(v);
}
/**
 * The Studio tab a tool opens in: Story for the story and world, Post for the
 * post tools, else the tab asked for. The breakdown is a Production view
 * again, the first tool of Prep (owner, 2026-12-12, the Studio's seven
 * sections: "Breakdown moves to Prep"); it was a Story section Dec 10–12.
 */
export function studioTabFor(tab: StudioTab, view: ProductionView | null | undefined): StudioTab {
  if (tab !== 'production' && tab !== 'post' && tab !== 'story') return tab;
  if (isPostView(view)) return 'post';
  if (isStoryView(view)) return 'story';
  return tab;
}

/**
 * The address of a place in one project. A Studio address names the project
 * (`&project=`), because the Studio otherwise opens whichever project was
 * active last: the project page's Next press, a milestone's Go or a line on
 * Home took a person to another project's stripboard (found on the live walk,
 * 2026-12-19). The Studio opens the named project and takes the name off the
 * address. A path (the editor, Jobs) carries no project; PlaceLink makes the
 * project active before it goes there.
 */
/**
 * A view whose useful part sits below a long list opens on that part (`#id`), so a link that says "cast them" does not land
 * above a 77-character list (owner, 2026-12-28). Every reader of a place (Next press, the guide, milestones, the brain) goes
 * through `placeHref`, so one entry here moves them all.
 */
export const VIEW_ANCHORS: Partial<Record<ProductionView, string>> = { cast: 'casting-board' };

/** The part of a Studio page a place opens on: its own `anchor`, else its view's (`VIEW_ANCHORS`). */
function studioAnchor(place: Extract<Place, { kind: 'studio' }>): string | null {
  return place.anchor ?? (place.view ? VIEW_ANCHORS[place.view] ?? null : null);
}

export function placeHref(place: Place, projectId: string): string {
  if (place.kind === 'hub') return `/projects/${projectId}${place.anchor ? `#${place.anchor}` : ''}`;
  if (place.kind === 'studio') {
    const project = projectId ? `&project=${encodeURIComponent(projectId)}` : '';
    return `/studio?tab=${studioTabFor(place.tab, place.view)}${place.view ? `&view=${place.view}` : ''}${place.section ? `&section=${place.section}` : ''}${project}${studioAnchor(place) ? `#${studioAnchor(place)}` : ''}`;
  }
  return place.path;
}

// ── Milestones ───────────────────────────────────────────────────

export interface MilestoneDef {
  id: string;
  phase: Phase;
  label: string;
  hint: string;
  place: Place;
  done: (s: ProjectSignals) => boolean;
  /** Whether the milestone belongs to this project at all (its rule's "applies when"); one that does not reads as done and is left out of the counts. */
  applies?: (s: ProjectSignals) => boolean;
  /** A pack's own milestone: only projects of these formats (or carrying one as a companion pack) have it at all. */
  formats?: readonly string[];
  /** Partial progress toward `done`, when it is a count. */
  progress?: (s: ProjectSignals) => { value: number; of: number };
  /** The facts it reads (computed from its rule). */
  reads: Fact[];
}

/** A list of milestone rules turned into the milestones every reader uses. */
export function compileMilestones(rules: readonly MilestoneRule[]): MilestoneDef[] {
  return rules.map((r) => {
    const { done, progress, applies } = r;
    return {
      id: r.id, phase: r.stage, label: r.label, hint: r.hint, place: r.place,
      ...(r.formats?.length ? { formats: r.formats } : {}),
      done: (s: ProjectSignals) => (applies && !evaluate(applies, s, s.answers)) || evaluate(done, s, s.answers),
      ...(applies ? { applies: (s: ProjectSignals) => evaluate(applies, s, s.answers) } : {}),
      ...(progress ? { progress: (s: ProjectSignals) => progressOf(progress, s) } : {}),
      reads: factsOf(applies ? { op: 'all', of: [done, applies] } : done, progress),
    };
  });
}

/**
 * The milestones, compiled from their rules (./rules/milestones): the rules are data, and every reader of
 * the milestones sees the same rules. `reads` names the facts each one reads, for "why this?". An admin's edits
 * (./rules/live) replace the contents of this list in place, so every reader sees them at once.
 */
export const MILESTONES: MilestoneDef[] = compileMilestones(MILESTONE_RULES);

// ── Tools ────────────────────────────────────────────────────────

export type ToolId =
  | 'script' | 'library' | 'story' | 'pitch' | 'soundtrack'
  | 'scenes' | 'breakdown' | 'revisions' | 'schedule' | 'crew' | 'budget' | 'share' | 'jobs' | 'onset'
  | 'post' | 'promos' | 'festivals' | 'portfolio';

export interface ToolDef {
  id: ToolId;
  label: string;
  blurb: string;
  phase: Phase;
  place: Place;
  /** Opens before its phase once this is true — the work has started. */
  early?: (s: ProjectSignals) => boolean;
  /** Its early opening isn't a deliberate step into the next phase (scenes come from writing). */
  notEvidence?: boolean;
}

export const TOOLS: ToolDef[] = [
  { id: 'script', label: 'Script editor', blurb: 'Write, with scenes kept in step.', phase: 'development', place: { kind: 'path', path: '/editor' } },
  { id: 'library', label: 'Library & boards', blurb: 'References, mood boards, uploads.', phase: 'development', place: { kind: 'studio', tab: 'library' } },
  { id: 'story', label: 'Beat board', blurb: 'Outline the story.', phase: 'development', place: { kind: 'studio', tab: 'production', view: 'story' } },
  { id: 'pitch', label: 'Pitch deck', blurb: 'Present the idea.', phase: 'development', place: { kind: 'studio', tab: 'library', section: 'pitch' } },
  { id: 'soundtrack', label: 'Sound', blurb: 'Music to work to, and for the film.', phase: 'development', place: { kind: 'studio', tab: 'library', section: 'sound' } },
  { id: 'share', label: 'Share page', blurb: 'A lookbook for crew and backers.', phase: 'development', place: { kind: 'studio', tab: 'share' } },

  { id: 'scenes', label: 'Scenes & shot lists', blurb: 'Every scene, its references and shots.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'story', section: 'scenes' }, early: (s) => s.scenes > 0, notEvidence: true },
  { id: 'breakdown', label: 'Breakdown & readiness', blurb: 'Tag what each scene needs; see what blocks it.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'production', view: 'breakdown' }, early: (s) => s.breakdown_elements > 0 },
  { id: 'revisions', label: 'Revisions', blurb: 'Lock a draft; changes after it are coloured pages.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'production', view: 'revisions' }, early: (s) => s.revisions > 0 },
  { id: 'schedule', label: 'Schedule & call sheets', blurb: 'Shoot days, call times, the day’s sheet.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'production', view: 'schedule' }, early: (s) => s.call_sheets > 0 },
  { id: 'crew', label: 'Cast & crew', blurb: 'Roles, casting, who’s on the day.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'production', view: 'crew' }, early: (s) => s.crew > 0 || s.castings > 0 },
  { id: 'budget', label: 'Budget', blurb: 'Estimate from the script; track actuals.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'production', view: 'money' }, early: (s) => s.budget_lines > 0 },
  { id: 'jobs', label: 'Jobs board', blurb: 'Find crew for open roles.', phase: 'pre-production', place: { kind: 'path', path: '/jobs' } },

  { id: 'onset', label: 'On set', blurb: 'The shoot day: the clock, shots got, scenes wrapped, continuity.', phase: 'production',
    place: { kind: 'studio', tab: 'production', view: 'onset' }, early: (s) => s.call_sheets > 0, notEvidence: true },

  { id: 'post', label: 'Cut review & delivery', blurb: 'Cuts, timecoded notes, the post pipeline.', phase: 'post-production',
    place: { kind: 'studio', tab: 'post' }, early: (s) => s.cuts > 0 || s.stages > 0 || s.deliverables > 0 },

  // Promotion is planned while the work is shaped, not after it is finished (Run D D4).
  { id: 'promos', label: 'Promos & campaigns', blurb: 'Plan how it will be promoted, from the idea on.', phase: 'development',
    place: { kind: 'studio', tab: 'library', section: 'promos' } },
  { id: 'festivals', label: 'Festivals', blurb: 'Submissions and results.', phase: 'delivery',
    place: { kind: 'hub', anchor: 'production' }, early: (s) => s.festivals_submitted > 0 },
  { id: 'portfolio', label: 'Portfolio', blurb: 'Show the finished work.', phase: 'delivery',
    place: { kind: 'path', path: '/portfolio' }, early: (s) => s.portfolio > 0 },
];

/** The tool that owns each Studio tab and Production view (tabs not listed are always open). */
export const STUDIO_TAB_TOOL: Partial<Record<StudioTab, ToolId>> = {
  story: 'story', post: 'post',
};

/**
 * The tool that owns a section inside a tab (its phase lock and intro): the
 * scenes section of Story, the promos section of Library (Release). The
 * breakdown entry serves only old links; the breakdown is a Production view.
 * Sections not listed are always open, like their tab.
 */
export const STUDIO_SECTION_TOOL: Partial<Record<StudioSection, ToolId>> = {
  scenes: 'scenes', breakdown: 'breakdown', promos: 'promos',
};
/**
 * Every Production view opens with the phase its work belongs to (the plan "Production tools by workflow stage", 2026-12-04): the
 * story tools with development, prep with pre-production, the shoot day and its logs with production. Two kinds stay open in
 * every phase and are left out on purpose: the Office group's records (purchase orders, claims, risk, comms: a producer needs
 * them from the first day to delivery; Money and Paperwork keep the phase they had) and the post tools in POST_VIEWS (VFX is planned in prep, dailies go to the editor
 * during the shoot). A tool still opens early once its work has started (the tool's `early`), and the owner can open everything.
 */
export const PRODUCTION_VIEW_TOOL: Partial<Record<ProductionView, ToolId>> = {
  story: 'story', world: 'story', director: 'story',
  revisions: 'revisions',
  breakdown: 'breakdown', readiness: 'breakdown', continuity: 'breakdown',
  locations: 'breakdown', scout: 'breakdown', permit: 'breakdown',
  props: 'breakdown', costume: 'breakdown', makeup: 'breakdown', extras: 'breakdown', gear: 'breakdown',
  shots: 'scenes',
  schedule: 'schedule', dood: 'schedule',
  cast: 'crew', crew: 'crew', rehearsal: 'crew',
  onset: 'onset', weather: 'onset', catering: 'onset', transport: 'onset', safety: 'onset',
  scriptsup: 'onset', camera: 'onset', sound: 'onset', mediaoffload: 'onset', stills: 'onset', reports: 'onset', wrap: 'onset',
  // The two office tools that already had a phase keep it: the Budget tool and its milestones are Money's, the paperwork follows the crew.
  money: 'budget', paperwork: 'crew',
};

// ── The computed view ────────────────────────────────────────────

export interface MilestoneState {
  id: string;
  label: string;
  hint: string;
  place: Place;
  done: boolean;
  /** The project's own answers rule it out ("not for this project"): shown as such, read as done, and not counted in the phase's totals. */
  notFor?: boolean;
  progress: { value: number; of: number } | null;
  /** For the pipeline and the deliverables: the next step of the finishing path and what it waits on, in one line. */
  detail?: string | null;
}

export interface PhaseState {
  id: Phase;
  label: string;
  abbr: string;
  index: number;
  milestones: MilestoneState[];
  done: number;
  total: number;
}

export interface ToolState {
  id: ToolId;
  label: string;
  blurb: string;
  place: Place;
  /** Index into `phases` where this tool unlocks for this project's format. */
  phaseIndex: number;
  phaseLabel: string;
  unlocked: boolean;
  /** Opened before its phase because the work already started. */
  early: boolean;
}

export interface ProjectProgress {
  /** False for a format with no phases: show no checklist and no phase. */
  phased: boolean;
  phases: PhaseState[];
  currentIndex: number;
  current: PhaseState;
  next: PhaseState | null;
  /** Every milestone of the current phase is done. */
  ready: boolean;
  /** Up to three undone milestones: the current phase first, then any left behind. */
  nextSteps: MilestoneState[];
  tools: ToolState[];
  /** Milestones done across the whole project, for a single progress figure. */
  totals: { done: number; total: number };
}

/** A milestone with no `formats` is everyone's; a pack's own belongs to its format and to any project carrying it as a companion. */
export function inPack(m: Pick<MilestoneDef, 'formats'>, s: Pick<ProjectSignals, 'project_type' | 'packs'>): boolean {
  if (!m.formats?.length) return true;
  const mine = [s.project_type, ...(s.packs ?? [])].map((f) => (f ?? '').trim().toLowerCase());
  return m.formats.some((f) => mine.includes(f.toLowerCase()));
}

export function computeProgress(s: ProjectSignals, opts: { unlockAll?: boolean } = {}): ProjectProgress {
  const format = s.format;
  // A format with no phases (a notes-and-files space) has no checklist, and every tool is open.
  const phased = format?.phased !== false;
  const unlockAll = !phased || (opts.unlockAll ?? s.unlock_all);
  const visible = phasesFor(format);
  const currentIndex = phaseIndexIn(format, mapStatusToPhase(s.status ?? undefined));
  const skipped = new Set(format?.skip_milestones ?? []);
  const steps = finishSteps(s);
  const detailOf = (id: string): string | null => {
    if (id === 'crew') return s.crew_roles_missing.length ? `Still to confirm: ${s.crew_roles_missing.join(', ')}` : null;
    if (id !== 'pipeline' && id !== 'deliverables') return null;
    const next = nextStep(steps, id === 'pipeline' ? 'stage' : 'deliverable');
    if (!next) return null;
    return next.state === 'ready' ? `Next: ${next.label}, ready to tick` : `Next: ${next.label}. ${next.blockers[0]?.text ?? ''}`.trim();
  };

  const phases: PhaseState[] = visible.map((p, index) => ({ ...p, index, milestones: [], done: 0, total: 0 }));
  for (const m of MILESTONES) {
    if (!phased || skipped.has(m.id) || !inPack(m, s)) continue;
    const phase = phases[phaseIndexIn(format, m.phase)];
    const notFor = !!m.applies && !m.applies(s);
    const done = notFor || m.done(s);
    const progress = m.progress ? m.progress(s) : null;
    const detail = done ? null : detailOf(m.id);
    phase.milestones.push({
      id: m.id, label: m.label, hint: m.hint, place: m.place, done,
      ...(notFor ? { notFor: true } : {}),
      progress: progress && progress.of > 0 ? progress : null,
      ...(detail ? { detail } : {}),
    });
    if (notFor) continue;
    phase.total += 1;
    if (done) phase.done += 1;
  }

  const current = phases[currentIndex];
  const nextSteps = [
    ...current.milestones.filter((m) => !m.done),
    ...phases.slice(0, currentIndex).flatMap((p) => p.milestones.filter((m) => !m.done)),
  ].slice(0, 3);

  const tools: ToolState[] = TOOLS.map((t) => {
    const phaseIndex = phaseIndexIn(format, t.phase);
    const byPhase = currentIndex >= phaseIndex;
    const early = !byPhase && !!t.early?.(s);
    return {
      id: t.id, label: t.label, blurb: t.blurb, place: t.place,
      phaseIndex, phaseLabel: phases[phaseIndex].label,
      unlocked: unlockAll || byPhase || early,
      early,
    };
  });

  return {
    phased,
    phases,
    currentIndex,
    current,
    next: phases[currentIndex + 1] ?? null,
    ready: current.total > 0 && current.done === current.total,
    nextSteps,
    tools,
    totals: phases.reduce((t, p) => ({ done: t.done + p.done, total: t.total + p.total }), { done: 0, total: 0 }),
  };
}

/** Tools a move to phase `index` opens that weren't open before it. */
export function toolsOpenedAt(progress: ProjectProgress, index: number): ToolState[] {
  return progress.tools.filter((t) => t.phaseIndex === index && !t.early);
}

export function toolState(progress: ProjectProgress | null, id: ToolId): ToolState | null {
  return progress?.tools.find((t) => t.id === id) ?? null;
}

/** An item tally read defensively: kind → Status → a whole count; anything malformed is dropped. */
export function toItemTally(raw: unknown): ItemTally {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, Record<string, number>> = {};
  for (const [kind, byStatus] of Object.entries(raw as Record<string, unknown>).slice(0, 60)) {
    if (!byStatus || typeof byStatus !== 'object' || Array.isArray(byStatus)) continue;
    const row: Record<string, number> = {};
    for (const [status, n] of Object.entries(byStatus as Record<string, unknown>).slice(0, 40)) if (typeof n === 'number' && Number.isInteger(n) && n > 0) row[status] = n;
    if (Object.keys(row).length) out[kind] = row;
  }
  return out;
}

/** Items (each a kind and its fields) counted by kind and Status, the shape the pack milestones read. */
export function tallyItems(rows: ReadonlyArray<{ kind: string; fields?: unknown }>): ItemTally {
  const out: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const f = r.fields && typeof r.fields === 'object' && !Array.isArray(r.fields) ? (r.fields as Record<string, unknown>) : {};
    const status = typeof f.status === 'string' ? f.status : '';
    const row = (out[r.kind] ??= {});
    row[status] = (row[status] ?? 0) + 1;
  }
  return out;
}

/** A count from the RPC's JSON (a number or numeric string); anything else, infinite or negative reads as zero. */
function count(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Normalises the RPC's JSON: missing or malformed fields read as zero. */
export function toSignals(raw: unknown): ProjectSignals | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out = { ...EMPTY_SIGNALS } as unknown as Record<string, unknown>;
  for (const key of Object.keys(EMPTY_SIGNALS)) {
    if (key === 'format') { out.format = toFormatRules(r.format); continue; }
    if (key === 'finish') { out.finish = toFinishSignals(r.finish); continue; }
    if (key === 'packs') { out.packs = []; continue; } // readSignals adds the companion formats from the project's settings
    if (key === 'answers') { out.answers = {}; continue; } // the progress read does not carry them; readSignals adds them
    if (key === 'item_tally') { out.item_tally = toItemTally(r.item_tally); continue; }
    if (key === 'crew_roles_missing') { out.crew_roles_missing = Array.isArray(r.crew_roles_missing) ? r.crew_roles_missing.filter((x): x is string => typeof x === 'string') : []; continue; }
    const base = (EMPTY_SIGNALS as unknown as Record<string, unknown>)[key];
    const v = r[key];
    if (typeof base === 'number') out[key] = count(v);
    else if (typeof base === 'boolean') out[key] = v === true;
    else out[key] = typeof v === 'string' ? v : null;
  }
  return out as unknown as ProjectSignals;
}

// ── Suggesting the next phase ────────────────────────────────────

export interface PhaseSuggestion {
  /** Index into `progress.phases` of the phase it suggests. */
  index: number;
  label: string;
  /** Why, in the project's own terms. */
  reasons: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The phase the project's own data says it has reached, if that's past the
 * one it's set to: the shoot has started (a dated day has arrived), every
 * scene is wrapped, the post pipeline is done — or the next phase's work has
 * already begun (its tools opened early), or this phase's milestones are
 * all done. `today` is the viewer's local date (YYYY-MM-DD).
 */
export function suggestPhase(s: ProjectSignals, progress: ProjectProgress, today: string): PhaseSuggestion | null {
  const at = (p: Phase) => progress.phases.findIndex((x) => x.id === p);
  const cur = progress.currentIndex;
  const candidates: Array<{ phase: Phase; reasons: string[] }> = [];

  // Hard signals: things that only happen in a later phase.
  if (s.deliverables > 0 && s.deliverables_done >= s.deliverables) candidates.push({ phase: 'delivery', reasons: ['every deliverable is done'] });
  else if (s.stages > 0 && s.stages_done >= s.stages) candidates.push({ phase: 'delivery', reasons: ['the post pipeline is finished'] });
  if (s.scenes > 0 && s.scenes_wrapped >= s.scenes) candidates.push({ phase: 'post-production', reasons: [`all ${plural(s.scenes, 'scene')} are wrapped`] });
  else if (s.cuts > 0) candidates.push({ phase: 'post-production', reasons: [`there’s ${plural(s.cuts, 'cut')} to review`] });
  if (s.shoot_start && s.shoot_start <= today) {
    candidates.push({ phase: 'production', reasons: [s.shoot_start === today ? 'your first shoot day is today' : 'your first shoot day has passed'] });
  } else if (s.scenes_wrapped > 0) {
    candidates.push({ phase: 'production', reasons: [`${plural(s.scenes_wrapped, 'scene')} already wrapped`] });
  }

  // The next phase's work has started, or this phase is done.
  const next = progress.phases[cur + 1];
  if (next) {
    const deliberate = new Set(TOOLS.filter((t) => !t.notEvidence).map((t) => t.id));
    const started = progress.tools.filter((t) => t.early && t.phaseIndex === cur + 1 && deliberate.has(t.id)).map((t) => t.label.toLowerCase());
    const reasons = [
      ...(progress.ready ? [`every ${progress.current.label} milestone is done`] : []),
      ...(started.length ? [`you’ve started on ${started.slice(0, 3).join(', ')}`] : []),
    ];
    if (reasons.length) candidates.push({ phase: next.id, reasons });
  }

  // The furthest phase the evidence reaches, past the current one.
  let best: PhaseSuggestion | null = null;
  for (const c of candidates) {
    const i = at(c.phase);
    if (i <= cur) continue;
    if (!best || i > best.index) best = { index: i, label: progress.phases[i].label, reasons: [...c.reasons] };
    else if (i === best.index) best.reasons.push(...c.reasons.filter((r) => !best!.reasons.includes(r)));
  }
  return best;
}
