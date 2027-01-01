// What post needs from the Sound section (BACKLOG 3.51): the finishing path's sound and music steps with their state, the cue
// sheet's licence counts in a sentence, and the Production tab's views that hold the sound work. Pure.
import type { FinishStep, StepState } from '@/lib/os/finish';
import { summarize, type Cue } from '@/lib/studio/cues';

/** The steps of the finishing path that are sound's and music's: the mix, the music, the stems and the cue sheet. */
export const SOUND_STEP_KEYS = ['sound-mix', 'music', 'audio-stems', 'cue-sheet'] as const;

const STATE_TEXT: Record<StepState, string> = { done: 'Done', lapsed: 'Proof gone', ready: 'Ready to tick', waiting: 'Waiting on an earlier step', needs: 'Work left' };

export function soundSteps(steps: readonly FinishStep[]): Array<{ key: string; label: string; state: StepState; text: string; blocker: string | null }> {
  const keep = new Set<string>(SOUND_STEP_KEYS);
  return steps.filter((s) => keep.has(s.key)).map((s) => ({ key: s.key, label: s.label, state: s.state, text: STATE_TEXT[s.state], blocker: s.blockers[0]?.text ?? null }));
}

/** The cue sheet in one sentence, or null when there are no cues. */
export function licenceLine(cues: readonly Pick<Cue, 'status' | 'fee' | 'tcIn' | 'tcOut'>[]): string | null {
  if (!cues.length) return null;
  const sum = summarize(cues as Cue[]);
  const parts = [`${sum.count} cue${sum.count === 1 ? '' : 's'}`];
  if (sum.denied) parts.push(`${sum.denied} denied`);
  if (sum.open) parts.push(`${sum.open} without a licence`);
  if (!sum.denied && !sum.open) parts.push('every cue may be used');
  return parts.join(' · ');
}

/** The Production tab's views that hold the sound work, with where each opens. */
export const SOUND_VIEWS = [
  { view: 'sound', label: 'Sound reports' },
  { view: 'spotting', label: 'Spotting' },
  { view: 'cues', label: 'Cue sheet' },
] as const;

export const productionViewHref = (projectId: string, view: string) => `/studio?project=${encodeURIComponent(projectId)}&tab=production&view=${encodeURIComponent(view)}`;
