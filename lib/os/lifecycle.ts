// Lifecycle: idea → massive project (Run D, owner 2026-12-11). A derived
// overlay over the phase engine, never a second status: the owner-declared
// phase and everything keyed to it are untouched. Lifecycle answers how far
// the work itself has come (Spark → Release, splitting Development where
// ideas actually live) and names the one next press, from existing
// milestones in idea-first order. Pure over (signals, progress, today).

import type { Place, ProjectProgress, ProjectSignals } from './progress';
import { FINISH_STEPS, type FinishKey } from './finish';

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

export interface Lifecycle {
  stage: LifecycleStageId;
  stageLabel: string;
  stageIndex: number;
  stages: Array<{ id: LifecycleStageId; label: string; state: 'done' | 'current' | 'ahead' }>;
  evidence: string[];
  next: NextPress | null;
  then: NextPress[];
  tracks: LifecycleTrack[];
  /** World / boards / pitch: the development ladder beside the spine. */
  rungs: LifecycleRung[];
}

const STAGES: Array<{ id: LifecycleStageId; label: string; ladder: string[] }> = [
  { id: 'spark', label: 'Spark', ladder: ['logline'] },
  { id: 'shaping', label: 'Shaping', ladder: ['beats', 'characters', 'references', 'script'] },
  { id: 'writing', label: 'Writing', ladder: ['script', 'characters', 'beats', 'references', 'crew'] },
  {
    id: 'prep', label: 'Prep',
    ladder: ['breakdown', 'crew', 'casting', 'casting-complete', 'locations', 'permits', 'budget', 'budget-approved', 'schedule', 'call-sheet', 'shots', 'lock-script'],
  },
  { id: 'shoot', label: 'Shoot', ladder: ['wrap-first', 'wrap-all', 'tasks'] },
  { id: 'post', label: 'Post', ladder: ['cut', 'notes', 'notes-resolved', 'cut-locked', 'pipeline'] },
  { id: 'finishing', label: 'Finishing', ladder: ['pipeline', 'deliverables'] },
  { id: 'release', label: 'Release', ladder: ['deliverables', 'share', 'festival', 'portfolio'] },
  // Selling (Run D D5): a signed deal, an accepted festival or a live campaign.
  { id: 'selling', label: 'Selling', ladder: ['festival', 'portfolio', 'share', 'deliverables'] },
];

function stageIndexOf(s: ProjectSignals, today: string): number {
  const prepEvidence = [s.breakdown_elements, s.revisions, s.call_sheets, s.locations, s.budget_lines, s.castings, s.crew_confirmed]
    .filter((n) => n > 0).length;
  const answers = Object.keys(s.answers ?? {}).length;
  // Furthest evidence wins; thresholds keep one stray record from lying.
  if (s.deals_signed > 0 || s.festivals_accepted > 0 || s.campaigns_live > 0) return 8;
  if ((s.deliverables > 0 && s.deliverables_done >= s.deliverables) || s.festivals_submitted > 0 || s.portfolio > 0) return 7;
  if (s.cuts_locked > 0 || s.stages_done > 0 || s.finish.some((f) => f.status === 'done')) return 6;
  if (s.cuts > 0 || s.stages > 0) return 5;
  if (s.scenes_wrapped > 0 || (s.shoot_start !== null && s.shoot_start <= today)) return 4;
  if (prepEvidence >= 2) return 3;
  if (s.scripts > 0 || s.beats >= 3 || s.characters > 0) return 2;
  if (s.logline || answers > 0 || s.media > 0 || s.boards > 0 || s.world_entries > 0 || s.pitch_boards > 0) return 1;
  return 0;
}

function evidenceOf(s: ProjectSignals): string[] {
  const out: string[] = [];
  if (s.logline) out.push('logline written');
  if (s.scripts > 0) out.push(`${s.scripts} script${s.scripts === 1 ? '' : 's'}`);
  if (s.scenes > 0) out.push(`${s.scenes} scenes`);
  if (s.beats > 0) out.push(`${s.beats} beat${s.beats === 1 ? '' : 's'}`);
  if (s.characters > 0) out.push(`${s.characters} character${s.characters === 1 ? '' : 's'}`);
  if (s.media > 0) out.push(`${s.media} reference${s.media === 1 ? '' : 's'}`);
  if (s.world_entries > 0) out.push(`${s.world_entries} world entr${s.world_entries === 1 ? 'y' : 'ies'}`);
  if (s.boards > 0) out.push(`${s.boards} board${s.boards === 1 ? '' : 's'}`);
  if (s.pitch_boards > 0) out.push('a pitch board');
  if (s.breakdown_elements > 0) out.push(`${s.breakdown_elements} breakdown elements`);
  if (s.crew_confirmed > 0) out.push(`${s.crew_confirmed} crew confirmed`);
  if (s.cast_roles > 0) out.push(`${s.cast_roles_cast} of ${s.cast_roles} roles cast`);
  if (s.scenes_wrapped > 0) out.push(`${s.scenes_wrapped} of ${s.scenes} scenes wrapped`);
  if (s.cuts > 0) out.push(`${s.cuts} cut${s.cuts === 1 ? '' : 's'}${s.cuts_locked > 0 ? `, ${s.cuts_locked} locked` : ''}`);
  if (s.deliverables > 0) out.push(`${s.deliverables_done} of ${s.deliverables} deliverables done`);
  if (s.festivals_submitted > 0) out.push(`${s.festivals_submitted} festival submission${s.festivals_submitted === 1 ? '' : 's'}`);
  if (s.portfolio > 0) out.push('in the portfolio');
  if (s.deals_signed > 0) out.push(`${s.deals_signed} signed deal${s.deals_signed === 1 ? '' : 's'}`);
  if (s.festivals_accepted > 0) out.push(`${s.festivals_accepted} festival${s.festivals_accepted === 1 ? '' : 's'} accepted`);
  if (s.campaigns_live > 0) out.push(`${s.campaigns_live} live campaign${s.campaigns_live === 1 ? '' : 's'}`);
  return out.slice(0, 4);
}

function tracksOf(s: ProjectSignals): LifecycleTrack[] {
  const finishDone = (key: string) => s.finish.some((f) => f.key === key && f.status === 'done');
  const story: LifecycleTrack = {
    id: 'story', label: 'Story',
    state: s.scripts > 0 && s.characters > 0 && s.beats >= 3 ? 'ready'
      : s.beats > 0 || s.characters > 0 || s.scripts > 0 || s.media > 0 || s.logline || s.world_entries > 0 || s.boards > 0 ? 'started' : 'not-started',
    evidence: [s.logline && 'logline', s.beats > 0 && `${s.beats} beats`, s.characters > 0 && `${s.characters} characters`,
      s.world_entries > 0 && `${s.world_entries} world entries`, s.boards > 0 && `${s.boards} boards`,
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
  const assets: LifecycleTrack = {
    id: 'assets', label: 'Assets',
    state: assetsReady ? 'ready' : s.media > 0 || s.media_shared > 0 || s.campaigns > 0 ? 'started' : 'not-started',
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
  const stageIndex = stageIndexOf(signals, today);
  const byId = new Map(progress.phases.flatMap((p) => p.milestones).map((m) => [m.id, m]));
  const ladder = [...new Set(STAGES.slice(stageIndex).flatMap((st) => st.ladder))];
  const presses: NextPress[] = [];
  for (const id of ladder) {
    const m = byId.get(id);
    if (!m || m.done || m.notFor) continue;
    presses.push({
      milestoneId: m.id, label: m.label, hint: m.hint, place: m.place,
      progress: m.progress,
      // In Selling the next press can be a deadline (Run D D5).
      detail: stageIndex === 8 && presses.length === 0 && signals.selling_deadline
        ? `Deadline: ${signals.selling_deadline}` : m.detail ?? null,
    });
    if (presses.length === 3) break;
  }
  return {
    stage: STAGES[stageIndex].id,
    stageLabel: STAGES[stageIndex].label,
    stageIndex,
    stages: STAGES.map((st, i) => ({
      id: st.id, label: st.label,
      state: i < stageIndex ? 'done' as const : i === stageIndex ? 'current' as const : 'ahead' as const,
    })),
    evidence: evidenceOf(signals),
    next: presses[0] ?? null,
    then: presses.slice(1),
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

/** The promo assets a campaign actually runs on (Run D D4), read off the finishing path. */
export const PROMO_ASSET_KEYS: FinishKey[] = ['trailer', 'key-art', 'stills', 'press-kit', 'social-cut'];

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
