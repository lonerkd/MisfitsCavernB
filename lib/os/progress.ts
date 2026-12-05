// ── The phase engine ─────────────────────────────────────────────
// A project is built up like Lego: each phase brings the tools that are
// useful at that point, and milestones — read from the project's real data,
// never ticked by hand — show what's done and what comes next. Tools unlock
// when the project reaches their phase, or earlier once the work they hold
// has started (a cut added during the shoot opens cut review). Owners can
// open everything at once in project settings.

import { type Phase, type FormatRules, phasesFor, mapStatusToPhase, phaseIndexIn, toFormatRules } from './phases';
import { PIPELINE, finishSteps, nextStep, toFinishSignals, type FinishSignal } from './finish';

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
  campaigns: number;
  festivals_submitted: number;
  portfolio: number;
}

export const EMPTY_SIGNALS: ProjectSignals = {
  status: null, project_type: null, format: null, visibility: null, unlock_all: false, logline: false,
  scripts: 0, characters: 0, scenes: 0, scenes_wrapped: 0, scenes_read: 0, documents: 0, documents_done: 0, documents_open: 0, beats: 0, media: 0, media_shared: 0,
  crew: 0, crew_confirmed: 0, castings: 0, cast_roles: 0, cast_roles_cast: 0, shots: 0, call_sheets: 0, call_sheets_issued: 0, locations: 0, locations_confirmed: 0, permits_open: 0, shoot_start: null, shoot_end: null, breakdown_elements: 0, revisions: 0, tasks: 0, tasks_done: 0, budget_lines: 0, budget_approved: false, milestones: 0,
  cuts: 0, cuts_locked: 0, post_notes: 0, post_notes_open: 0, stages: 0, stages_done: 0, deliverables: 0, deliverables_done: 0, finish: [],
  campaigns: 0, festivals_submitted: 0, portfolio: 0,
};

/** Where a milestone or tool is worked on. `hub` is the project page. */
export type Place =
  | { kind: 'hub'; anchor?: 'logline' | 'production' | 'brief' | 'guide' }
  | { kind: 'studio'; tab: StudioTab; view?: ProductionView; section?: StudioSection }
  | { kind: 'path'; path: string };

/** A part of a Studio tab a link can open on (`?section=`): the Post tab's finishing path or its cut review. */
export type StudioSection = 'pipeline' | 'review';
export type StudioTab = 'overview' | 'library' | 'story' | 'scenes' | 'production' | 'post' | 'promos' | 'pitch' | 'share';
/** Every Production view, in the order of the tab. The type is derived from this list, so a page that validates `?view=` can never disagree with it. */
export const PRODUCTION_VIEWS = ['story', 'breakdown', 'readiness', 'locations', 'money', 'paperwork', 'schedule', 'onset', 'crew', 'continuity', 'shots', 'reports', 'weather', 'transport', 'catering', 'safety', 'props', 'cast', 'comms', 'dood', 'gear', 'wrap', 'rehearsal', 'scout', 'revisions', 'director', 'risk', 'camera', 'sound', 'vfx', 'costume', 'permit', 'scriptsup', 'po', 'mediaoffload', 'makeup', 'stills', 'extras', 'editorial', 'claims', 'cues', 'spotting', 'world'] as const;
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
  editorial: 'After the shoot', spotting: 'After the shoot', cues: 'After the shoot', vfx: 'After the shoot',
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
  crew: 'Cast & crew',
};

/**
 * The tools that feed post open in the Post tab, beside cut review and the finishing path, not in Production. They stay Production
 * views by id (a role's suite, its workflow, presence and print all name them that way); only where they open changed (2026-12-04).
 * An old link (`?tab=production&view=vfx`) still lands: the Studio reads it as the Post tab.
 */
export const POST_VIEWS = ['editorial', 'spotting', 'cues', 'vfx'] as const satisfies readonly ProductionView[];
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
/** The Studio tab a tool opens in: Story for the story and world, Post for the post tools, else the tab asked for. */
export function studioTabFor(tab: StudioTab, view: ProductionView | null | undefined): StudioTab {
  if (tab !== 'production' && tab !== 'post' && tab !== 'story') return tab;
  if (isPostView(view)) return 'post';
  if (isStoryView(view)) return 'story';
  return tab;
}

export function placeHref(place: Place, projectId: string): string {
  if (place.kind === 'hub') return `/projects/${projectId}${place.anchor ? `#${place.anchor}` : ''}`;
  if (place.kind === 'studio') return `/studio?tab=${studioTabFor(place.tab, place.view)}${place.view ? `&view=${place.view}` : ''}${place.section ? `&section=${place.section}` : ''}`;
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
  /** Partial progress toward `done`, when it is a count. */
  progress?: (s: ProjectSignals) => { value: number; of: number };
}

export const MILESTONES: MilestoneDef[] = [
  // Development — find the story.
  { id: 'logline', phase: 'development', label: 'Write the logline', hint: 'A sentence or two. It leads the pitch deck and the share page.',
    place: { kind: 'hub', anchor: 'logline' }, done: (s) => s.logline },
  { id: 'script', phase: 'development', label: 'Start the script', hint: 'Scene headings (INT./EXT.) become scenes in Studio as you write.',
    place: { kind: 'path', path: '/editor' }, done: (s) => s.scripts > 0 },
  { id: 'characters', phase: 'development', label: 'Build a character', hint: 'Characters panel in the editor: who they are, what they want.',
    place: { kind: 'path', path: '/editor?panel=script' }, done: (s) => s.characters > 0 },
  { id: 'beats', phase: 'development', label: 'Outline three beats', hint: 'The spine of the story, on the beat board.',
    place: { kind: 'studio', tab: 'production', view: 'story' }, done: (s) => s.beats >= 3,
    progress: (s) => ({ value: Math.min(s.beats, 3), of: 3 }) },
  { id: 'references', phase: 'development', label: 'Gather five references', hint: 'Images, clips and links for the look and feel.',
    place: { kind: 'studio', tab: 'library' }, done: (s) => s.media >= 5,
    progress: (s) => ({ value: Math.min(s.media, 5), of: 5 }) },

  // Pre-production — plan the shoot.
  { id: 'crew', phase: 'pre-production', label: 'Bring in your crew', hint: 'Invite collaborators, or post roles to the Jobs board; they count once they have accepted.',
    place: { kind: 'hub', anchor: 'production' }, done: (s) => s.crew_confirmed > 0 },
  { id: 'breakdown', phase: 'pre-production', label: 'Break the script down', hint: 'Tag what each scene needs: props, wardrobe, vehicles, cast.',
    place: { kind: 'studio', tab: 'production', view: 'breakdown' }, done: (s) => s.breakdown_elements > 0 },
  { id: 'lock-script', phase: 'pre-production', label: 'Lock the shooting script', hint: 'Lock a draft: changes after it become coloured revision pages.',
    place: { kind: 'studio', tab: 'production', view: 'revisions' }, done: (s) => s.revisions > 0 },
  { id: 'locations', phase: 'pre-production', label: 'Confirm your locations', hint: 'Every location marked confirmed, with an address and a contact.',
    place: { kind: 'studio', tab: 'production', view: 'locations' }, done: (s) => s.locations > 0 && s.locations_confirmed >= s.locations,
    progress: (s) => ({ value: s.locations_confirmed, of: s.locations }) },
  { id: 'permits', phase: 'pre-production', label: 'Clear the permits', hint: 'No location left needing or waiting on a permit.',
    place: { kind: 'studio', tab: 'production', view: 'paperwork' }, done: (s) => s.locations > 0 && s.permits_open === 0 },
  { id: 'casting', phase: 'pre-production', label: 'Cast a role', hint: 'Match characters to people on the crew.',
    place: { kind: 'studio', tab: 'production', view: 'crew' }, done: (s) => s.castings > 0 },
  { id: 'casting-complete', phase: 'pre-production', label: 'Cast every role in the film', hint: 'Every character who is in a scene has someone cast; the count is read from the scenes, not typed.',
    place: { kind: 'studio', tab: 'production', view: 'crew' }, done: (s) => s.cast_roles > 0 && s.cast_roles_cast >= s.cast_roles,
    progress: (s) => ({ value: s.cast_roles_cast, of: s.cast_roles }) },
  { id: 'shots', phase: 'pre-production', label: 'Plan your shots', hint: 'A shot list for each scene.',
    place: { kind: 'studio', tab: 'scenes' }, done: (s) => s.shots > 0 },
  { id: 'budget', phase: 'pre-production', label: 'Set a budget', hint: 'Estimate one from the script, then adjust.',
    place: { kind: 'studio', tab: 'production', view: 'money' }, done: (s) => s.budget_lines > 0 },
  { id: 'budget-approved', phase: 'pre-production', label: 'Approve the budget', hint: 'The owner presses Approve on Money once the lines are right; a later change shows as changed since approved.',
    place: { kind: 'studio', tab: 'production', view: 'money' }, done: (s) => s.budget_approved },
  { id: 'schedule', phase: 'pre-production', label: 'Date your first shoot day', hint: 'Schedule → call sheet with a date.',
    place: { kind: 'studio', tab: 'production', view: 'schedule' }, done: (s) => s.call_sheets > 0 },
  { id: 'call-sheet', phase: 'pre-production', label: 'Issue the first call sheet', hint: 'Issuing sends it to the crew and records who has seen it.',
    place: { kind: 'studio', tab: 'production', view: 'schedule' }, done: (s) => s.call_sheets_issued > 0 },

  // Production — shoot it.
  { id: 'wrap-first', phase: 'production', label: 'Wrap your first scene', hint: 'Mark scenes wrapped as you shoot them.',
    place: { kind: 'studio', tab: 'production', view: 'schedule' }, done: (s) => s.scenes_wrapped > 0 },
  { id: 'wrap-all', phase: 'production', label: 'Wrap every scene', hint: 'The shoot is done when every scene is.',
    place: { kind: 'studio', tab: 'production', view: 'schedule' }, done: (s) => s.scenes > 0 && s.scenes_wrapped >= s.scenes,
    progress: (s) => ({ value: s.scenes_wrapped, of: s.scenes }) },
  { id: 'tasks', phase: 'production', label: 'Clear the task list', hint: 'Every task on the project page done.',
    place: { kind: 'hub', anchor: 'production' }, done: (s) => s.tasks > 0 && s.tasks_done >= s.tasks,
    progress: (s) => ({ value: s.tasks_done, of: s.tasks }) },

  // Post-production — find the film in the edit.
  { id: 'cut', phase: 'post-production', label: 'Add your first cut', hint: 'A link or a video from the library.',
    place: { kind: 'studio', tab: 'post' }, done: (s) => s.cuts > 0 },
  { id: 'notes', phase: 'post-production', label: 'Review it with notes', hint: 'Timecoded notes, by department.',
    place: { kind: 'studio', tab: 'post' }, done: (s) => s.post_notes > 0 },
  { id: 'notes-resolved', phase: 'post-production', label: 'Resolve every note', hint: 'Nothing left open on any cut.',
    place: { kind: 'studio', tab: 'post' }, done: (s) => s.post_notes > 0 && s.post_notes_open === 0,
    progress: (s) => ({ value: s.post_notes - s.post_notes_open, of: s.post_notes }) },
  { id: 'cut-locked', phase: 'post-production', label: 'Lock the cut', hint: 'The owner locks the cut the film is finished on: it freezes, and notes go on the next cut.',
    place: { kind: 'studio', tab: 'post' }, done: (s) => s.cuts_locked > 0 },
  { id: 'pipeline', phase: 'post-production', label: 'Finish the post pipeline', hint: 'Picture lock, then sound, music, colour and titles, then the master: each step ticks only when the work behind it is real.',
    place: PIPELINE, done: (s) => s.stages > 0 && s.stages_done >= s.stages,
    progress: (s) => ({ value: s.stages_done, of: s.stages }) },

  // Delivery — get it seen.
  { id: 'deliverables', phase: 'delivery', label: 'Deliver everything', hint: 'Every deliverable with its file attached: the master, stems, subtitles, the cue sheet, the press kit.',
    place: PIPELINE, done: (s) => s.deliverables > 0 && s.deliverables_done >= s.deliverables,
    progress: (s) => ({ value: s.deliverables_done, of: s.deliverables }) },
  { id: 'share', phase: 'delivery', label: 'Share it', hint: 'Open the project by link or to everyone.',
    place: { kind: 'studio', tab: 'share' }, done: (s) => s.visibility === 'link' || s.visibility === 'public' },
  { id: 'festival', phase: 'delivery', label: 'Submit to a festival', hint: 'Track submissions and results on the project page.',
    place: { kind: 'hub', anchor: 'production' }, done: (s) => s.festivals_submitted > 0 },
  { id: 'portfolio', phase: 'delivery', label: 'Add it to your portfolio', hint: 'Show the work on your profile.',
    place: { kind: 'path', path: '/portfolio' }, done: (s) => s.portfolio > 0 },
];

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
  { id: 'pitch', label: 'Pitch deck', blurb: 'Present the idea.', phase: 'development', place: { kind: 'studio', tab: 'pitch' } },
  { id: 'soundtrack', label: 'Sound', blurb: 'Music to work to, and for the film.', phase: 'development', place: { kind: 'path', path: '/soundtrack' } },
  { id: 'share', label: 'Share page', blurb: 'A lookbook for crew and backers.', phase: 'development', place: { kind: 'studio', tab: 'share' } },

  { id: 'scenes', label: 'Scenes & shot lists', blurb: 'Every scene, its references and shots.', phase: 'pre-production',
    place: { kind: 'studio', tab: 'scenes' }, early: (s) => s.scenes > 0, notEvidence: true },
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

  { id: 'promos', label: 'Promos & campaigns', blurb: 'Plan the release.', phase: 'delivery',
    place: { kind: 'studio', tab: 'promos' }, early: (s) => s.campaigns > 0 },
  { id: 'festivals', label: 'Festivals', blurb: 'Submissions and results.', phase: 'delivery',
    place: { kind: 'hub', anchor: 'production' }, early: (s) => s.festivals_submitted > 0 },
  { id: 'portfolio', label: 'Portfolio', blurb: 'Show the finished work.', phase: 'delivery',
    place: { kind: 'path', path: '/portfolio' }, early: (s) => s.portfolio > 0 },
];

/** The tool that owns each Studio tab and Production view (tabs not listed are always open). */
export const STUDIO_TAB_TOOL: Partial<Record<StudioTab, ToolId>> = {
  story: 'story', scenes: 'scenes', post: 'post', promos: 'promos',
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
    if (id !== 'pipeline' && id !== 'deliverables') return null;
    const next = nextStep(steps, id === 'pipeline' ? 'stage' : 'deliverable');
    if (!next) return null;
    return next.state === 'ready' ? `Next: ${next.label}, ready to tick` : `Next: ${next.label}. ${next.blockers[0]?.text ?? ''}`.trim();
  };

  const phases: PhaseState[] = visible.map((p, index) => ({ ...p, index, milestones: [], done: 0, total: 0 }));
  for (const m of MILESTONES) {
    if (!phased || skipped.has(m.id)) continue;
    const phase = phases[phaseIndexIn(format, m.phase)];
    const done = m.done(s);
    const progress = m.progress ? m.progress(s) : null;
    const detail = done ? null : detailOf(m.id);
    phase.milestones.push({
      id: m.id, label: m.label, hint: m.hint, place: m.place, done,
      progress: progress && progress.of > 0 ? progress : null,
      ...(detail ? { detail } : {}),
    });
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
