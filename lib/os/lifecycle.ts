// Lifecycle: idea → massive project (Run D, owner 2026-12-11). A derived
// overlay over the phase engine, never a second status: the owner-declared
// phase and everything keyed to it are untouched. Lifecycle answers how far
// the work itself has come (Spark → Release, splitting Development where
// ideas actually live) and names the one next press, from existing
// milestones in idea-first order. Pure over (signals, progress, today).

import type { Place, ProjectProgress, ProjectSignals } from './progress';

export type LifecycleStageId =
  'spark' | 'shaping' | 'writing' | 'prep' | 'shoot' | 'post' | 'finishing' | 'release';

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

export interface Lifecycle {
  stage: LifecycleStageId;
  stageLabel: string;
  stageIndex: number;
  stages: Array<{ id: LifecycleStageId; label: string; state: 'done' | 'current' | 'ahead' }>;
  evidence: string[];
  next: NextPress | null;
  then: NextPress[];
  tracks: LifecycleTrack[];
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
];

function stageIndexOf(s: ProjectSignals, today: string): number {
  const prepEvidence = [s.breakdown_elements, s.revisions, s.call_sheets, s.locations, s.budget_lines, s.castings, s.crew_confirmed]
    .filter((n) => n > 0).length;
  const answers = Object.keys(s.answers ?? {}).length;
  // Furthest evidence wins; thresholds keep one stray record from lying.
  if ((s.deliverables > 0 && s.deliverables_done >= s.deliverables) || s.festivals_submitted > 0 || s.portfolio > 0) return 7;
  if (s.cuts_locked > 0 || s.stages_done > 0 || s.finish.some((f) => f.status === 'done')) return 6;
  if (s.cuts > 0 || s.stages > 0) return 5;
  if (s.scenes_wrapped > 0 || (s.shoot_start !== null && s.shoot_start <= today)) return 4;
  if (prepEvidence >= 2) return 3;
  if (s.scripts > 0 || s.beats >= 3 || s.characters > 0) return 2;
  if (s.logline || answers > 0 || s.media > 0) return 1;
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
  if (s.breakdown_elements > 0) out.push(`${s.breakdown_elements} breakdown elements`);
  if (s.crew_confirmed > 0) out.push(`${s.crew_confirmed} crew confirmed`);
  if (s.cast_roles > 0) out.push(`${s.cast_roles_cast} of ${s.cast_roles} roles cast`);
  if (s.scenes_wrapped > 0) out.push(`${s.scenes_wrapped} of ${s.scenes} scenes wrapped`);
  if (s.cuts > 0) out.push(`${s.cuts} cut${s.cuts === 1 ? '' : 's'}${s.cuts_locked > 0 ? `, ${s.cuts_locked} locked` : ''}`);
  if (s.deliverables > 0) out.push(`${s.deliverables_done} of ${s.deliverables} deliverables done`);
  if (s.festivals_submitted > 0) out.push(`${s.festivals_submitted} festival submission${s.festivals_submitted === 1 ? '' : 's'}`);
  if (s.portfolio > 0) out.push('in the portfolio');
  return out.slice(0, 4);
}

function tracksOf(s: ProjectSignals): LifecycleTrack[] {
  const finishDone = (key: string) => s.finish.some((f) => f.key === key && f.status === 'done');
  const story: LifecycleTrack = {
    id: 'story', label: 'Story',
    state: s.scripts > 0 && s.characters > 0 && s.beats >= 3 ? 'ready'
      : s.beats > 0 || s.characters > 0 || s.scripts > 0 || s.media > 0 || s.logline ? 'started' : 'not-started',
    evidence: [s.logline && 'logline', s.beats > 0 && `${s.beats} beats`, s.characters > 0 && `${s.characters} characters`, s.scripts > 0 && `${s.scripts} script${s.scripts === 1 ? '' : 's'}`]
      .filter(Boolean).join(', ') || 'nothing yet',
  };
  const people: LifecycleTrack = {
    id: 'people', label: 'People',
    state: s.cast_roles > 0 && s.cast_roles_cast >= s.cast_roles && s.crew_confirmed > 0 ? 'ready'
      : s.crew > 0 || s.castings > 0 || s.crew_confirmed > 0 ? 'started' : 'not-started',
    evidence: s.cast_roles > 0
      ? `${s.cast_roles_cast} of ${s.cast_roles} roles cast${s.crew_confirmed > 0 ? `, ${s.crew_confirmed} crew confirmed` : ''}`
      : s.crew_confirmed > 0 ? `${s.crew_confirmed} crew confirmed` : 'nobody yet',
  };
  const assetsReady = (finishDone('key-art') && finishDone('trailer')) || (s.campaigns > 0 && s.media_shared > 0);
  const assets: LifecycleTrack = {
    id: 'assets', label: 'Assets',
    state: assetsReady ? 'ready' : s.media > 0 || s.media_shared > 0 || s.campaigns > 0 ? 'started' : 'not-started',
    evidence: [s.media > 0 && `${s.media} references`, s.media_shared > 0 && `${s.media_shared} shared`,
      finishDone('key-art') && 'key art done', finishDone('trailer') && 'trailer done',
      s.campaigns > 0 && `${s.campaigns} campaign${s.campaigns === 1 ? '' : 's'}`].filter(Boolean).join(', ') || 'nothing yet',
  };
  const selling: LifecycleTrack = {
    id: 'selling', label: 'Money & selling',
    state: s.budget_approved && (s.festivals_submitted > 0 || s.portfolio > 0) ? 'ready'
      : s.budget_lines > 0 || s.festivals_submitted > 0 || s.portfolio > 0 || s.campaigns > 0
        || s.visibility === 'link' || s.visibility === 'public' ? 'started' : 'not-started',
    evidence: [s.budget_lines > 0 && `${s.budget_lines} budget lines${s.budget_approved ? ', approved' : ''}`,
      s.festivals_submitted > 0 && `${s.festivals_submitted} festival submissions`,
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
      progress: m.progress, detail: m.detail ?? null,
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
  };
}
