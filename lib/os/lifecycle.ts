// Lifecycle: idea → massive project (Run D, owner 2026-12-11). A derived
// overlay over the phase engine, never a second status: the owner-declared
// phase and everything keyed to it are untouched. Lifecycle subdivides the
// declared phase — it never outruns it (Dec 12: a portfolio entry read as
// Release on a film in pre-production). Portfolio/festival/asset evidence
// beyond the phase is track evidence and a suggestPhase banner, not a stage.
// It names the one next press, from existing milestones in idea-first order.
// Pure over (signals, progress, today).

import type { Place, ProjectProgress, ProjectSignals } from './progress';
import type { Phase } from './phases';
import { FINISH_STEPS, STAGE_KEYS, type FinishKey } from './finish';

export type LifecycleStageId =
  'spark' | 'shaping' | 'writing' | 'prep' | 'shoot' | 'post' | 'finishing' | 'release' | 'selling';

export interface NextPress {
  milestoneId: string;
  label: string;
  hint: string;
  place: Place;
  progress: { value: number; of: number } | null;
  detail: string | null;
}

export type TrackState = 'not-started' | 'started' | 'ready';
export interface LifecycleTrack {
  id: 'story' | 'people' | 'assets' | 'selling';
  label: string;
  state: TrackState;
  evidence: string;
}

/** A fleshing-out rung (Run D D2): visible progress that is deliberately not a milestone, so phase totals never churn. */
export interface LifecycleRung {
  id: 'world' | 'boards' | 'pitch';
  label: string;
  done: boolean;
  evidence: string;
  place: Place;
}

export type StageState = 'done' | 'current' | 'open' | 'ahead';

export interface LifecycleStage {
  id: LifecycleStageId;
  label: string;
  /** done only when earned: every milestone of the stage is done/notFor. open: behind the current stage with work still undone. */
  state: StageState;
  earned: boolean;
  done: number;
  total: number;
}

/** One word of the sidebar spine (Write/Prep/Shoot/Post/Release); Spark/Shaping/Writing, Finishing and Selling are its sub-states. */
export interface LifecycleSpine {
  id: 'write' | 'prep' | 'shoot' | 'post' | 'release';
  label: string;
  state: StageState;
  earned: boolean;
  done: number;
  total: number;
  /** The current sub-state inside this band, when it has its own word. */
  subLabel: string | null;
}

/** A stage the format adds inside a phase, with where its milestones stand. */
export interface FormatStageState { id: string; label: string; phase: Phase; done: number; total: number; state: 'done' | 'current' | 'ahead' }

export interface Lifecycle {
  /** The format's own stages (an anime's storyboard to compositing), empty for a format with none. */
  formatStages: FormatStageState[];
  stage: LifecycleStageId;
  stageLabel: string;
  stageIndex: number;
  stages: LifecycleStage[];
  spine: LifecycleSpine[];
  /** The owner phase's label, only when the format renames it — otherwise the stage word stands alone. */
  phaseLabel: string | null;
  evidence: string[];
  next: NextPress | null;
  then: NextPress[];
  /** Undone milestones from earlier stages, named once instead of truncated away. */
  behind: Array<{ milestoneId: string; label: string }>;
  tracks: LifecycleTrack[];
  /** World / boards / pitch: the development ladder beside the spine. */
  rungs: LifecycleRung[];
}

interface StageDef {
  id: LifecycleStageId;
  label: string;
  /** The owner phase this stage subdivides. The stage never leaves this band. */
  phase: Phase;
  ladder: string[];
  /** Milestones that earn the tick and make the fraction (the ladder minus fall-through presses owned by a later stage). */
  fraction: string[];
}

const DEV = ['logline', 'script', 'characters', 'beats', 'references'];
const PREP = ['breakdown', 'crew', 'casting', 'casting-complete', 'locations', 'permits', 'budget', 'budget-approved', 'schedule', 'call-sheet', 'shots', 'lock-script'];
const POST = ['cut', 'notes', 'notes-resolved', 'cut-locked', 'pipeline'];
const DELIVERY = ['deliverables', 'share', 'festival', 'portfolio'];

const STAGES: StageDef[] = [
  { id: 'spark', label: 'Spark', phase: 'development', ladder: ['logline'], fraction: ['logline'] },
  { id: 'shaping', label: 'Shaping', phase: 'development', ladder: ['beats', 'characters', 'references', 'script'], fraction: ['logline', 'beats', 'characters', 'references'] },
  { id: 'writing', label: 'Writing', phase: 'development', ladder: ['script', 'characters', 'beats', 'references', 'crew'], fraction: DEV },
  { id: 'prep', label: 'Prep', phase: 'pre-production', ladder: PREP, fraction: PREP },
  { id: 'shoot', label: 'Shoot', phase: 'production', ladder: ['wrap-first', 'wrap-all', 'tasks'], fraction: ['wrap-first', 'wrap-all', 'tasks'] },
  { id: 'post', label: 'Post', phase: 'post-production', ladder: POST, fraction: POST },
  { id: 'finishing', label: 'Finishing', phase: 'post-production', ladder: ['pipeline', 'deliverables'], fraction: ['pipeline', 'deliverables'] },
  { id: 'release', label: 'Release', phase: 'delivery', ladder: DELIVERY, fraction: DELIVERY },
  // Selling (Run D D5): a signed deal, an accepted festival or a live campaign.
  { id: 'selling', label: 'Selling', phase: 'delivery', ladder: ['festival', 'portfolio', 'share', 'deliverables'], fraction: DELIVERY },
];

/** The sidebar spine: five words, sub-states inside Write/Post/Release. Fractions are the phase milestone sets, so they agree with PhasePanel. */
const SPINE: Array<{ id: LifecycleSpine['id']; label: string; stages: number[]; fraction: string[] }> = [
  { id: 'write', label: 'Write', stages: [0, 1, 2], fraction: DEV },
  { id: 'prep', label: 'Prep', stages: [3], fraction: PREP },
  { id: 'shoot', label: 'Shoot', stages: [4], fraction: ['wrap-first', 'wrap-all', 'tasks'] },
  { id: 'post', label: 'Post', stages: [5, 6], fraction: POST },
  { id: 'release', label: 'Release', stages: [7, 8], fraction: DELIVERY },
];

const CANONICAL_PHASE_LABEL: Record<Phase, string> = {
  development: 'Development', 'pre-production': 'Pre-Production', production: 'Production',
  'post-production': 'Post-Production', delivery: 'Delivery',
};

/**
 * Stage band = owner phase band. Evidence subdivides the declared phase and
 * never outruns it: a portfolio entry, a festival submission, a poster, a
 * seeded pipeline row or a slipped shoot date in an earlier phase is track
 * evidence (and suggestPhase's banner), not a stage. `today` is accepted for
 * the pure signature; no stage is entered by a date alone any more.
 */
function stageIndexOf(s: ProjectSignals, progress: ProjectProgress, _today: string): number {
  void _today;
  switch (progress.current.id) {
    case 'development': {
      const answers = Object.keys(s.answers ?? {}).length;
      if (s.scripts > 0 || s.beats >= 3 || s.characters > 0) return 2;
      if (s.logline || answers > 0 || s.media > 0 || s.boards > 0 || s.world_entries > 0 || s.pitch_boards > 0) return 1;
      return 0;
    }
    case 'pre-production':
      return 3;
    case 'production':
      return 4;
    case 'post-production': {
      // Finishing is the master path moving, not any promo asset done early.
      const masterPath = s.finish.some((f) => f.status === 'done' && (STAGE_KEYS as readonly string[]).includes(f.key));
      return s.cuts_locked > 0 || s.stages_done > 0 || masterPath ? 6 : 5;
    }
    case 'delivery':
      return s.deals_signed > 0 || s.festivals_accepted > 0 || s.campaigns_live > 0 ? 8 : 7;
  }
}

/** Receipts for the stage being claimed, stage-defining fact first; track-only facts (portfolio, festival, assets) receipt only their own stages. */
function evidenceOf(s: ProjectSignals, stageIndex: number): string[] {
  const facts: Record<string, string | null> = {
    logline: s.logline ? 'logline written' : null,
    scripts: s.scripts > 0 ? `${s.scripts} script${s.scripts === 1 ? '' : 's'}` : null,
    scenes: s.scenes > 0 ? `${s.scenes} scenes` : null,
    beats: s.beats > 0 ? `${s.beats} beat${s.beats === 1 ? '' : 's'}` : null,
    characters: s.characters > 0 ? `${s.characters} character${s.characters === 1 ? '' : 's'}` : null,
    references: s.media > 0 ? `${s.media} reference${s.media === 1 ? '' : 's'}` : null,
    world: s.world_entries > 0 ? `${s.world_entries} world entr${s.world_entries === 1 ? 'y' : 'ies'}` : null,
    boards: s.boards > 0 ? `${s.boards} board${s.boards === 1 ? '' : 's'}` : null,
    pitch: s.pitch_boards > 0 ? 'a pitch board' : null,
    breakdown: s.breakdown_elements > 0 ? `${s.breakdown_elements} breakdown elements` : null,
    budget: s.budget_lines > 0 ? `${s.budget_lines} budget lines` : null,
    locations: s.locations > 0 ? `${s.locations} location${s.locations === 1 ? '' : 's'}` : null,
    crew: s.crew_confirmed > 0 ? `${s.crew_confirmed} crew confirmed` : null,
    cast: s.cast_roles > 0 ? `${s.cast_roles_cast} of ${s.cast_roles} roles cast` : null,
    wrapped: s.scenes_wrapped > 0 ? `${s.scenes_wrapped} of ${s.scenes} scenes wrapped` : null,
    shootStart: s.shoot_start ? `shoot dated ${s.shoot_start}` : null,
    cuts: s.cuts > 0 ? `${s.cuts} cut${s.cuts === 1 ? '' : 's'}${s.cuts_locked > 0 ? `, ${s.cuts_locked} locked` : ''}` : null,
    pipeline: s.stages > 0 ? `${s.stages_done} of ${s.stages} pipeline steps done` : null,
    deliverables: s.deliverables > 0 ? `${s.deliverables_done} of ${s.deliverables} deliverables done` : null,
    festivals: s.festivals_submitted > 0 ? `${s.festivals_submitted} festival submission${s.festivals_submitted === 1 ? '' : 's'}` : null,
    portfolio: s.portfolio > 0 ? 'in the portfolio' : null,
    deals: s.deals_signed > 0 ? `${s.deals_signed} signed deal${s.deals_signed === 1 ? '' : 's'}` : null,
    accepted: s.festivals_accepted > 0 ? `${s.festivals_accepted} festival${s.festivals_accepted === 1 ? '' : 's'} accepted` : null,
    live: s.campaigns_live > 0 ? `${s.campaigns_live} live campaign${s.campaigns_live === 1 ? '' : 's'}` : null,
  };
  const order: Record<LifecycleStageId, string[]> = {
    spark: [],
    shaping: ['logline', 'references', 'beats', 'world', 'boards', 'pitch', 'characters'],
    writing: ['scripts', 'scenes', 'characters', 'beats', 'references', 'logline'],
    prep: ['breakdown', 'cast', 'budget', 'locations', 'crew', 'scripts', 'scenes'],
    shoot: ['wrapped', 'shootStart', 'scenes', 'crew', 'cast'],
    post: ['cuts', 'pipeline', 'wrapped', 'scenes'],
    finishing: ['cuts', 'pipeline', 'deliverables'],
    release: ['deliverables', 'portfolio', 'festivals'],
    selling: ['deals', 'accepted', 'live', 'deliverables', 'portfolio', 'festivals'],
  };
  return order[STAGES[stageIndex].id].map((k) => facts[k]).filter((x): x is string => !!x).slice(0, 4);
}

/** The promo assets a campaign actually runs on (Run D D4), read off the finishing path. */
export const PROMO_ASSET_KEYS: FinishKey[] = ['trailer', 'key-art', 'stills', 'press-kit', 'social-cut'];

function tracksOf(s: ProjectSignals): LifecycleTrack[] {
  const finishDone = (key: string) => s.finish.some((f) => f.key === key && f.status === 'done');
  const story: LifecycleTrack = {
    id: 'story', label: 'Story',
    state: s.scripts > 0 && s.characters > 0 && s.beats >= 3 ? 'ready'
      : s.beats > 0 || s.characters > 0 || s.scripts > 0 || s.media > 0 || s.logline || s.world_entries > 0 || s.boards > 0 ? 'started' : 'not-started',
    evidence: [s.logline && 'logline', s.beats > 0 && `${s.beats} beats`, s.characters > 0 && `${s.characters} characters`,
      s.world_entries > 0 && `${s.world_entries} world entries`, s.boards > 0 && `${s.boards} boards`,
      s.pitch_boards > 0 && 'a pitch board',
      s.scripts > 0 && `${s.scripts} script${s.scripts === 1 ? '' : 's'}`]
      .filter(Boolean).join(', ') || 'nothing yet',
  };
  const people: LifecycleTrack = {
    id: 'people', label: 'People',
    state: s.cast_roles > 0 && s.cast_roles_cast >= s.cast_roles && s.crew_confirmed > 0 ? 'ready'
      : s.crew > 0 || s.castings > 0 || s.crew_confirmed > 0 || s.job_posts_open > 0 || s.casting_candidates > 0 ? 'started' : 'not-started',
    evidence: [
      s.cast_roles > 0 && `${s.cast_roles_cast} of ${s.cast_roles} roles cast`,
      s.crew_confirmed > 0 && `${s.crew_confirmed} crew confirmed`,
      s.job_posts_open > 0 && `${s.job_posts_open} open post${s.job_posts_open === 1 ? '' : 's'}`,
      s.casting_candidates > 0 && `${s.casting_candidates} candidate${s.casting_candidates === 1 ? '' : 's'}`,
    ].filter(Boolean).join(', ') || 'nobody yet',
  };
  const assetsReady = (finishDone('key-art') && finishDone('trailer')) || (s.campaigns > 0 && s.media_shared > 0);
  // A poster finished during prep is Assets started — never a Finishing stage.
  const assetDone = PROMO_ASSET_KEYS.some((k) => finishDone(k));
  const assets: LifecycleTrack = {
    id: 'assets', label: 'Assets',
    state: assetsReady ? 'ready' : s.media > 0 || s.media_shared > 0 || s.campaigns > 0 || assetDone ? 'started' : 'not-started',
    evidence: [s.media > 0 && `${s.media} references`, s.media_shared > 0 && `${s.media_shared} shared`,
      finishDone('key-art') && 'key art done', finishDone('trailer') && 'trailer done',
      s.campaigns > 0 && `${s.campaigns} campaign${s.campaigns === 1 ? '' : 's'}${s.campaigns_live > 0 ? `, ${s.campaigns_live} live` : ''}${s.campaigns_dated > 0 ? `, ${s.campaigns_dated} dated` : ''}`].filter(Boolean).join(', ') || 'nothing yet',
  };
  const selling: LifecycleTrack = {
    id: 'selling', label: 'Money & selling',
    state: s.deals_signed > 0 || s.festivals_accepted > 0 || (s.budget_approved && (s.festivals_submitted > 0 || s.portfolio > 0)) ? 'ready'
      : s.budget_lines > 0 || s.festivals_submitted > 0 || s.festivals_planned > 0 || s.portfolio > 0 || s.campaigns > 0 || s.deals_open > 0
        || s.visibility === 'link' || s.visibility === 'public' ? 'started' : 'not-started',
    evidence: [s.budget_lines > 0 && `${s.budget_lines} budget lines${s.budget_approved ? ', approved' : ''}`,
      s.deals_signed > 0 && `${s.deals_signed} signed deal${s.deals_signed === 1 ? '' : 's'}`,
      s.deals_open > 0 && `${s.deals_open} deal${s.deals_open === 1 ? '' : 's'} in play`,
      s.festivals_accepted > 0 && `${s.festivals_accepted} accepted`,
      s.festivals_submitted > 0 && `${s.festivals_submitted} festival submissions`,
      s.festivals_planned > 0 && `${s.festivals_planned} planned`,
      s.campaigns_live > 0 && `${s.campaigns_live} live campaign${s.campaigns_live === 1 ? '' : 's'}`,
      s.portfolio > 0 && 'in the portfolio'].filter(Boolean).join(', ') || 'nothing yet',
  };
  return [story, people, assets, selling];
}

/** Null for a format with no phases. `today` is the viewer's local YYYY-MM-DD. */
export function lifecycleOf(signals: ProjectSignals, progress: ProjectProgress, today: string): Lifecycle | null {
  if (!progress.phased) return null;
  const stageIndex = stageIndexOf(signals, progress, today);
  const byId = new Map(progress.phases.flatMap((p) => p.milestones).map((m) => [m.id, m]));
  const countOf = (ids: string[]) => {
    const present = [...new Set(ids)].map((id) => byId.get(id)).filter((m) => m && !m.notFor);
    return { done: present.filter((m) => m!.done).length, total: present.length };
  };
  const stateOf = (index: number, earned: boolean): StageState =>
    index === stageIndex ? 'current' : earned ? 'done' : index < stageIndex ? 'open' : 'ahead';

  const stages: LifecycleStage[] = STAGES.map((st, i) => {
    const { done, total } = countOf(st.fraction);
    const earned = total > 0 && done === total;
    return { id: st.id, label: st.label, state: stateOf(i, earned), earned, done, total };
  });
  // The format's own stages: each is closed by its milestones; the first one still open inside the current phase is the current one.
  const formatStages: FormatStageState[] = [];
  let currentTaken = false;
  for (const fs of signals.format?.stages ?? []) {
    const { done, total } = countOf(fs.milestones);
    if (total === 0) continue;
    const closed = done === total;
    const inPhase = fs.phase === progress.current.id;
    const state = closed ? 'done' : inPhase && !currentTaken ? 'current' : 'ahead';
    if (state === 'current') currentTaken = true;
    formatStages.push({ id: fs.id, label: fs.label, phase: fs.phase, done, total, state });
  }
  const spine: LifecycleSpine[] = SPINE.map((band) => {
    const { done, total } = countOf(band.fraction);
    const earned = total > 0 && done === total;
    const current = band.stages.includes(stageIndex);
    return {
      id: band.id, label: band.label, earned, done, total,
      state: current ? 'current' : earned ? 'done' : band.stages[band.stages.length - 1] < stageIndex ? 'open' : 'ahead',
      subLabel: current ? (formatStages.find((f) => f.state === 'current')?.label ?? (STAGES[stageIndex].label !== band.label ? STAGES[stageIndex].label : null)) : null,
    };
  });

  const ladder = [...new Set(STAGES.slice(stageIndex).flatMap((st) => st.ladder))];
  const presses: NextPress[] = [];
  for (const id of ladder) {
    const m = byId.get(id);
    if (!m || m.done || m.notFor) continue;
    presses.push({
      milestoneId: m.id, label: m.label, hint: m.hint, place: m.place,
      progress: m.progress,
      // In Selling the next press can be a deadline (Run D D5).
      detail: STAGES[stageIndex].id === 'selling' && presses.length === 0 && signals.selling_deadline
        ? `Deadline: ${signals.selling_deadline}` : m.detail ?? null,
    });
    if (presses.length === 3) break;
  }

  // Still open behind you: undone milestones of earlier stages that the
  // press ladder does not already carry, named once, quietly.
  const ladderSet = new Set(ladder);
  const behindIds = [...new Set(STAGES.slice(0, stageIndex).flatMap((st) => st.fraction))]
    .filter((id) => !ladderSet.has(id));
  const behind = behindIds
    .map((id) => byId.get(id))
    .filter((m) => m && !m.done && !m.notFor)
    .map((m) => ({ milestoneId: m!.id, label: m!.label }));

  return {
    stage: STAGES[stageIndex].id,
    stageLabel: STAGES[stageIndex].label,
    stageIndex,
    stages,
    formatStages,
    spine,
    phaseLabel: progress.current.label !== CANONICAL_PHASE_LABEL[progress.current.id] ? progress.current.label : null,
    evidence: evidenceOf(signals, stageIndex),
    next: presses[0] ?? null,
    then: presses.slice(1),
    behind,
    tracks: tracksOf(signals),
    rungs: rungsOf(signals),
  };
}

function rungsOf(s: ProjectSignals): LifecycleRung[] {
  return [
    { id: 'world', label: 'World', done: s.world_entries > 0,
      evidence: s.world_entries > 0 ? `${s.world_entries} entr${s.world_entries === 1 ? 'y' : 'ies'}` : 'not started',
      place: { kind: 'studio', tab: 'story', view: 'world' } },
    { id: 'boards', label: 'Boards', done: s.boards > 0,
      evidence: s.boards > 0 ? `${s.boards} board${s.boards === 1 ? '' : 's'}` : 'not started',
      place: { kind: 'studio', tab: 'library', section: 'boards' } },
    { id: 'pitch', label: 'Pitch', done: s.pitch_boards > 0,
      evidence: s.pitch_boards > 0 ? `${s.pitch_boards} pitch board${s.pitch_boards === 1 ? '' : 's'}` : 'not started',
      place: { kind: 'studio', tab: 'library', section: 'pitch' } },
  ];
}

/** The surfaces whose empty state can name the stage (Run D D2). */
export type StageSurface = 'story' | 'characters' | 'world' | 'boards' | 'pitch';

/**
 * One stage-aware line for an empty surface: where the work is, and whether
 * this surface is the press that matters now or one that can wait. Null once
 * the project is past Writing — by then the surface speaks for itself.
 */
export function stageEmptyLine(stage: LifecycleStageId, surface: StageSurface): string | null {
  if (stage !== 'spark' && stage !== 'shaping' && stage !== 'writing') return null;
  const label = STAGES.find((st) => st.id === stage)!.label;
  const lines: Record<StageSurface, Record<string, string>> = {
    story: {
      spark: 'You are at Spark: the logline comes first, then the beats live here.',
      shaping: 'You are shaping: beats are the spine everything else hangs on.',
      writing: 'You are writing: beats keep the pages honest.',
    },
    characters: {
      spark: 'You are at Spark: characters arrive once the idea has a logline and beats.',
      shaping: 'You are shaping: name who is in it before the pages — they can start here, ahead of the script.',
      writing: 'You are writing: characters appear here as they speak in the screenplay.',
    },
    world: {
      spark: 'You are at Spark: the world can wait for the logline, or start as one rule the story obeys.',
      shaping: 'You are shaping: one place, rule or piece of lore makes the world real.',
      writing: 'You are writing: canon here keeps the pages consistent.',
    },
    boards: {
      spark: 'You are at Spark: a board is a fine first material — tone before pages.',
      shaping: 'You are shaping: boards carry the look while the story finds its spine.',
      writing: 'You are writing: boards hold the look the script is reaching for.',
    },
    pitch: {
      spark: 'You are at Spark: the pitch can wait — logline and beats first.',
      shaping: 'You are shaping: a pitch board can grow from the logline, beats and references you already have.',
      writing: 'You are writing: the pitch board sells what the pages are becoming.',
    },
  };
  return lines[surface][stage] ?? `You are at ${label}.`;
}

export interface PromoAsset {
  key: FinishKey;
  label: string;
  /** done: the deliverable is done. waiting: on the path, not done. not-on-path: this format's path has no such step. */
  state: 'done' | 'waiting' | 'not-on-path';
}

export function promoAssets(s: ProjectSignals): PromoAsset[] {
  return PROMO_ASSET_KEYS.map((key) => {
    const step = s.finish.find((f) => f.key === key);
    return {
      key,
      label: FINISH_STEPS[key].label,
      state: !step ? 'not-on-path' as const : step.status === 'done' ? 'done' as const : 'waiting' as const,
    };
  });
}
