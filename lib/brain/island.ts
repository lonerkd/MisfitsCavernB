// The island's brain controls (Project Brain B2): the project's top needs
// as the island's controls, so the buttons stop being route-static where a
// project is in scope. The island is the project's next-up slot — it takes
// the top of B1's ranking across every place, and each control goes to the
// place the need is fixed. B1 decides who can act on a need and what was
// dismissed; this surface adds only its own constraints: how many controls
// the deck carries, and a gate of the surface's own (a control whose fix
// place cannot be opened from here is not offered — a button that goes
// nowhere is a lie), applied before the limit so a filtered-out need never
// eats a slot. Pure, like the read and the ranking: the caller binds the
// navigation to the places the controls carry.

import type { Place } from '../os/progress';
import type { ProjectNeed } from './needs';
import { recommend, type BrainViewer } from './rank';
import { rankSuggestions, type BrainSuggestion } from './suggest';
import type { GuidanceState } from '../guides/guidance';

/** One island control, as data: the surface binds the navigation. */
export interface BrainControl {
  /** The pill action id: 'need:<need id>' or 'suggestion:<suggestion id>'. */
  id: string;
  /** What the control says — the need, in the read's own words. */
  label: string;
  /** Where the control takes you: the place the need is fixed. */
  place: Place;
  /** The need behind the control — absent on a suggestion control. */
  need?: ProjectNeed;
  /** The suggestion behind the control (D-2's lane) — absent on a need control. */
  suggestion?: BrainSuggestion;
  /**
   * Dismiss this need for the viewer — their own memory (Global Brain
   * layer 2), so it never surfaces for them again. Bound by the surface
   * that owns the decision store, never by this pure derivation; absent
   * when the surface cannot offer it.
   */
  dismiss?: () => void;
  /** Why this is offered, in one sentence — the island's second pill button shows it. Absent on a suggestion. */
  why?: string;
}

/** How many needs the island carries at once — the deck is a glance, not a list. */
export const ISLAND_BRAIN_LIMIT = 2;

export interface BrainControlOptions {
  /** Needs the viewer has dismissed — never nagged twice (B1's feedback). */
  dismissed?: ReadonlySet<string>;
  /** The viewer's guidance state (WF-1) — brief/guide needs stay out while it says no pushes. */
  guidance?: GuidanceState | null;
  /** Keep only the top this many controls, after ranking and filtering. */
  limit?: number;
  /** This surface's own gate, applied before the limit. */
  where?: (need: ProjectNeed) => boolean;
}

/**
 * The controls the island shows for this project and this viewer, in
 * ranking order. Quiet — an empty list — when nothing is actionable for
 * the viewer: the surface then keeps whatever controls it already had.
 */
export function brainControls(
  needs: readonly ProjectNeed[],
  viewer: BrainViewer,
  options: BrainControlOptions = {},
): BrainControl[] {
  const limit = options.limit ?? ISLAND_BRAIN_LIMIT;
  if (limit <= 0) return [];
  const { items } = recommend(needs, viewer, { dismissed: options.dismissed, guidance: options.guidance });
  const kept = options.where ? items.filter(options.where) : items;
  return kept.slice(0, limit).map((need) => ({
    id: `need:${need.id}`,
    label: need.detail,
    place: need.place,
    need,
  }));
}

/**
 * The suggestion lane's controls (D-2): offers, ranked by the lane's own
 * weights and filtered by the viewer's memory, in the same control shape
 * as the needs — the surface binds navigation and dismissal the same
 * way. Suggestions always ride UNDER the needs: the caller gives this
 * only the deck slots the needs did not take.
 */
export function suggestionControls(
  suggestions: readonly BrainSuggestion[],
  options: { dismissed?: ReadonlySet<string>; limit?: number } = {},
): BrainControl[] {
  const limit = options.limit ?? 0;
  if (limit <= 0) return [];
  return rankSuggestions([...suggestions], { dismissed: options.dismissed, limit }).map((s) => ({
    id: `suggestion:${s.id}`,
    label: s.label,
    place: s.place,
    suggestion: s,
  }));
}
