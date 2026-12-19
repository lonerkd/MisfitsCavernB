// The project brain's ranking and decision rules (Project Brain B1): given
// B0's needs-read, which needs surface, for whom, and when. One ranking —
// Readiness' "what unblocks the most" generalised across every domain —
// and one set of decision rules every surface shares, so the island, the
// hub and Production's next-up can never disagree about what a project
// needs most. Pure, like the read: the caller assembles the viewer (their
// resolved capabilities, whether they own the project) and the moment
// (where they are, or the project's next-up slot).
//
// A need becomes a recommendation only when all three hold (the spec's
// decision rules):
//   1. it is actionable now — its own dependencies are met. That gate
//      lives in the read itself: B0 never emits a need whose moment has
//      not come (the guide's later steps wait behind its next one; the
//      optional Readiness checks never become needs at all).
//   2. the viewing role can act on it — the need's capability is one the
//      viewer holds, or the need is the owner's alone and the viewer is
//      the owner. A need with no capability gate is anyone's who can
//      shape the project.
//   3. it is the moment for it — the viewer is in the place the need
//      belongs to, or the surface is the project's next-up slot, which
//      takes the top of the ranking across every place.
// Dismissals feed back through the caller: a dismissed need is never
// surfaced again, and a completed one simply leaves the read.

import type { Place } from '../os/progress';
import type { ProjectNeed } from './needs';

/** Who is looking: their resolved capabilities on this project, and whether it is theirs. */
import { guidancePushes, type GuidanceState } from '../guides/guidance';

export interface BrainViewer {
  capabilities: ReadonlySet<string>;
  isOwner: boolean;
}

export interface RecommendOptions {
  /**
   * Where the viewer is. Given, only needs that belong to this place
   * surface; omitted, the surface is the project's next-up slot and the
   * top of the ranking surfaces across every place.
   */
  at?: Place;
  /** Needs the viewer has dismissed — never nagged twice. */
  dismissed?: ReadonlySet<string>;
  /**
   * The viewer's guidance state on this project (WF-1). While guidance
   * may not push at them — off, or muted on this project — the brief and
   * guide needs stay out of the push surfaces; every other domain is
   * untouched, and the panels themselves are doors, not pushes.
   */
  guidance?: GuidanceState | null;
  /** Keep only the top this many, after ranking. */
  limit?: number;
  /** Lifecycle stage id (Run D D7): needs of the stage's own domains rank first among equals. */
  stage?: string | null;
}

export interface Recommendations {
  /** The needs that surface, in ranking order. */
  items: ProjectNeed[];
  /** Nothing surfaces — the brain stays quiet. */
  quiet: boolean;
}

/**
 * The one ranking: by unblock value, most first — a need that gates three
 * scenes outranks one that gates one, which outranks a leaf that gates
 * none (dependencies first, leaves last). Equal values keep the read's
 * own order, which is already grouped the way the domains read.
 */
/** Which domains belong to which lifecycle stage (Run D D7). */
const STAGE_DOMAINS: Readonly<Record<string, readonly string[]>> = {
  spark: ['brief', 'guide'],
  shaping: ['brief', 'guide', 'casting'],
  writing: ['scenes', 'guide'],
  prep: ['scenes', 'casting', 'staffing', 'paperwork', 'budget'],
  shoot: ['scenes', 'paperwork'],
  post: ['guide'],
  finishing: ['guide', 'budget'],
  release: ['budget', 'paperwork'],
  selling: ['budget', 'paperwork'],
};

export function rankNeeds(needs: readonly ProjectNeed[], stage?: string | null): ProjectNeed[] {
  const own = new Set(stage ? STAGE_DOMAINS[stage] ?? [] : []);
  const weight = (n: ProjectNeed) => (own.has(n.domain) ? 1 : 0);
  return needs
    .map((need, index) => ({ need, index }))
    .sort((a, b) => b.need.unblocks - a.need.unblocks || weight(b.need) - weight(a.need) || a.index - b.index)
    .map(({ need }) => need);
}

/** Decision rule 2: can this viewer act on this need? */
export function canActOn(need: ProjectNeed, viewer: BrainViewer): boolean {
  if (need.ownerOnly) return viewer.isOwner;
  if (need.capability != null) return viewer.capabilities.has(need.capability);
  return true;
}

/** The same place, at the grain the surfaces navigate: a need placed on a whole tab matches any view in it. */
function samePlace(a: Place, b: Place): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'hub' && b.kind === 'hub') return a.anchor === b.anchor;
  if (a.kind === 'path' && b.kind === 'path') return a.path === b.path;
  if (a.kind === 'studio' && b.kind === 'studio') {
    if (a.tab !== b.tab) return false;
    if (a.view != null && b.view != null && a.view !== b.view) return false;
    if (a.section != null && b.section != null && a.section !== b.section) return false;
    return true;
  }
  return false;
}

/**
 * The decision rules over the read: rank, drop what this viewer cannot
 * act on, what they have dismissed, and what does not belong to this
 * moment — what remains is what surfaces, in ranking order.
 */
export function recommend(
  needs: readonly ProjectNeed[],
  viewer: BrainViewer,
  options: RecommendOptions = {},
): Recommendations {
  const { at, dismissed, limit, guidance, stage } = options;
  const pushes = guidancePushes(guidance);
  const items = rankNeeds(needs, stage).filter((need) => {
    if (!pushes && (need.domain === 'brief' || need.domain === 'guide')) return false;
    if (dismissed?.has(need.id)) return false;
    if (!canActOn(need, viewer)) return false;
    if (at && !samePlace(need.place, at)) return false;
    return true;
  });
  const kept = limit != null ? items.slice(0, Math.max(0, limit)) : items;
  return { items: kept, quiet: kept.length === 0 };
}
