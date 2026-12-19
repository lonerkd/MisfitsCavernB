// One Next slot (LIFECYCLE-RUN-D §6.4, finishing D7): the hub used to stack
// four next-voices — brain "Next up", Next Press, the milestone list's next,
// and the Path's guide step. Arbitration is one pure order:
//   dated deadline / today's shoot  >  guide step  >  lifecycle press
// Brain needs never headline; they render as "also open" inside the slot
// (and as marked rooms in the cavern). Pure over its candidates.

import type { Place, ProjectSignals } from './progress';

export type NextSource = 'deadline' | 'guide' | 'lifecycle';

export interface NextCandidate {
  source: NextSource;
  label: string;
  hint: string;
  place: Place;
  detail?: string | null;
}

export interface AlsoOpen {
  source: NextSource | 'brain';
  label: string;
  place: Place;
}

export interface ArbitratedNext {
  winner: NextCandidate | null;
  alsoOpen: AlsoOpen[];
}

const ORDER: NextSource[] = ['deadline', 'guide', 'lifecycle'];

/**
 * Pick the one headline. Every losing candidate and the brain's top need
 * stay visible as also-open (deduped by label against the winner), so
 * arbitration hides nothing — it only stops four voices shouting "next".
 */
export function arbitrateNext(input: {
  deadline?: NextCandidate | null;
  guide?: NextCandidate | null;
  lifecycle?: NextCandidate | null;
  brain?: { label: string; place: Place } | null;
}): ArbitratedNext {
  const candidates = ORDER.map((s) => input[s]).filter((c): c is NextCandidate => !!c);
  const winner = candidates[0] ?? null;
  const alsoOpen: AlsoOpen[] = [];
  const seen = new Set<string>(winner ? [winner.label.trim().toLowerCase()] : []);
  for (const c of candidates.slice(1)) {
    const key = c.label.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    alsoOpen.push({ source: c.source, label: c.label, place: c.place });
  }
  if (input.brain && !seen.has(input.brain.label.trim().toLowerCase())) {
    alsoOpen.push({ source: 'brain', label: input.brain.label, place: input.brain.place });
  }
  return { winner, alsoOpen };
}

/**
 * The dated-deadline candidate from signals alone: today's shoot day, or
 * the nearest selling deadline already computed in words (deal, delivery
 * or festival — lib/supabase/progress.ts). A past shoot date is not a
 * deadline; it is suggestPhase's business, never a headline.
 */
export function deadlineCandidate(signals: ProjectSignals, today: string): NextCandidate | null {
  if (signals.shoot_start && signals.shoot_start === today) {
    return {
      source: 'deadline',
      label: 'Shoot day is today',
      hint: 'The call sheet, your call and the day’s scenes lead today.',
      place: { kind: 'studio', tab: 'production', view: 'onset' },
      detail: `Dated ${today}`,
    };
  }
  if (signals.selling_deadline) {
    return {
      source: 'deadline',
      label: `Deadline: ${signals.selling_deadline}`,
      hint: 'A dated deal, delivery or festival deadline is the nearest dated thing on this project.',
      place: { kind: 'hub', anchor: 'production' },
    };
  }
  return null;
}
