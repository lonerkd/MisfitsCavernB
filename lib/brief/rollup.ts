// The brief as a rollup (brief/guide redesign, Slice 2): one line per question, what is known and what is missing, each
// missing one pointing at the tool that owns it. Pure; the panel draws it and "carve" mode keeps the full question list.

import type { Phase } from '@/lib/os/phases';
import type { Place } from '@/lib/os/progress';
import { questionOwner, visibleQuestions, type Answers, type AskPlace, type BriefQuestion, type BriefValue, type ProjectContext } from './core';

/** Each tool a question can be asked in: its name and the place that opens it. */
export const ASK_TARGETS: Record<AskPlace, { label: string; place: Place }> = {
  crew: { label: 'Crew', place: { kind: 'studio', tab: 'production', view: 'crew' } },
  breakdown: { label: 'the Breakdown', place: { kind: 'studio', tab: 'production', view: 'breakdown' } },
  lounge: { label: 'the Lounge', place: { kind: 'path', path: '/lounge' } },
  schedule: { label: 'the Schedule', place: { kind: 'studio', tab: 'production', view: 'schedule' } },
  cast: { label: 'Cast', place: { kind: 'studio', tab: 'production', view: 'cast' } },
  story: { label: 'Story', place: { kind: 'studio', tab: 'story' } },
  post: { label: 'Post', place: { kind: 'studio', tab: 'post' } },
  share: { label: 'Share', place: { kind: 'studio', tab: 'share' } },
};

export interface RollupRow {
  key: string;
  label: string;
  phase: Phase;
  /** The answer in words, or null while it is missing. */
  known: string | null;
  tool: { place: AskPlace; label: string; target: Place };
}

/** An answer in the words of its options (a number with its unit). */
export function answerWords(q: BriefQuestion, v: BriefValue | undefined): string | null {
  if (v == null) return null;
  if (typeof v === 'number') return q.unit ? `${v} ${q.unit}` : String(v);
  const ids = Array.isArray(v) ? v : [v];
  if (!ids.length) return null;
  return ids.map((id) => q.options.find((o) => o.id === id)?.label ?? id).join(', ');
}

/** Every question this project is asked, as a known or missing line, in the catalogue's order. */
export function briefRollup(questions: BriefQuestion[], answers: Answers, format: string | null, lens: string | null = null, context: ProjectContext | null = null): RollupRow[] {
  return visibleQuestions(questions, answers, format, lens, context).map((q) => {
    const place = questionOwner(q);
    return {
      key: q.key, label: q.label, phase: q.phase, known: answerWords(q, answers[q.key]),
      tool: { place, label: ASK_TARGETS[place].label, target: ASK_TARGETS[place].place },
    };
  });
}

/** The first question still missing, from the phase the project is in onward. */
export function nextMissing(rows: RollupRow[], phase: Phase, order: readonly Phase[]): RollupRow | null {
  const from = order.indexOf(phase);
  const missing = rows.filter((r) => r.known == null);
  return missing.find((r) => order.indexOf(r.phase) >= from) ?? missing[0] ?? null;
}
