// The brain's suggestion lane (D-2): where dispersal lands when it isn't
// data yet.
//
// The needs read speaks only in blockers — things wrong that someone must
// fix. But most of what the script (and later, every other capture point)
// proves arrives as an OFFER: elements the breakdown could tag, a first
// stripboard, the characters carrying the film. Until now those offers had
// no home in the brain, so they either became manual chores or were never
// made (the dispersal audit, Dec 4, 2026). This lane holds them with the
// owner's rule: every word translates to value, or at minimum a weighted
// suggestion here. Suggestions rank BELOW blockers on every surface, are
// filtered by the same per-person memory (Layer 2 dismissals), and acting
// on one is always a human's tap — the lane never writes.

import type { Place } from '../os/progress';
import type { ProjectSuggestion } from '../breakdown/disperse';
import type { ProposedDay } from '../studio/stripboard-proposal';

export interface BrainSuggestion {
  /** Stable id — the key Layer 2 memory dismisses by. */
  id: string;
  kind: 'breakdown' | 'stripboard';
  /** The offer, in one line: "Tag Glass in 35 scenes". */
  label: string;
  /** Why it's offered, when a line of why helps: "A first board: 49 days from your locations". */
  detail?: string;
  /** The producer's weight — coverage, on a whole-script scale. */
  weight: number;
  /** Where acting on the offer goes. */
  place: Place;
}

export interface RankSuggestionsOptions {
  /** Need ids this viewer has dismissed (Layer 2 memory) — never resurfaced. */
  dismissed?: ReadonlySet<string>;
  limit?: number;
}

/** Rank the lane for one viewer: heaviest first, dismissed gone. */
export function rankSuggestions(suggestions: BrainSuggestion[], options: RankSuggestionsOptions = {}): BrainSuggestion[] {
  const dismissed = options.dismissed ?? new Set<string>();
  const kept = suggestions.filter((s) => !dismissed.has(s.id));
  kept.sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label));
  return options.limit != null ? kept.slice(0, Math.max(0, options.limit)) : kept;
}

const BREAKDOWN_PLACE: Place = { kind: 'studio', tab: 'production', view: 'breakdown' };
const SCHEDULE_PLACE: Place = { kind: 'studio', tab: 'production', view: 'schedule' };

/** D-1's offers, as brain suggestions. Weight is the dispersal weight. */
export function breakdownSuggestions(offers: ProjectSuggestion[]): BrainSuggestion[] {
  return offers.map((o) => ({
    id: `breakdown:${o.name.toLowerCase()}`,
    kind: 'breakdown' as const,
    label: `Tag ${o.name} in ${o.sceneIds.length} ${o.sceneIds.length === 1 ? 'scene' : 'scenes'}`,
    detail: o.reason === 'detected' || o.reason === 'noticed' ? 'New in the script' : undefined,
    weight: o.weight,
    place: BREAKDOWN_PLACE,
  }));
}

/**
 * D-3's proposed board, as one suggestion. Its weight is the number of
 * scenes it places — a whole-script offer outweighs any single element,
 * which is right: approving it unblocks the DOOD, call sheets and labour.
 */
export function stripboardSuggestion(days: ProposedDay[]): BrainSuggestion | null {
  if (!days.length) return null;
  const scenes = days.reduce((n, d) => n + d.sceneIds.length, 0);
  const locations = new Set(days.flatMap((d) => d.locations)).size;
  return {
    id: 'stripboard:proposal',
    kind: 'stripboard',
    label: `A first board: ${days.length} ${days.length === 1 ? 'day' : 'days'}`,
    detail: `${scenes} scenes placed across ${locations} ${locations === 1 ? 'location' : 'locations'} — approve it or reshape it in Schedule`,
    weight: scenes,
    place: SCHEDULE_PLACE,
  };
}
