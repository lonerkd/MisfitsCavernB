// P0 (backlog 3.58): the front door of Production leads with what this project needs next. The needs are the project
// brain's own ranking (recommend); only the ones whose fix lives in a Production view are offered here, each with the
// view it opens, so the lead is always one tap from the work. Quiet — an empty list — when nothing is actionable.
import { brainControls, type BrainControl } from './island';
import type { BrainViewer } from './rank';
import type { ProjectNeed } from './needs';
import type { ProductionView } from '@/lib/os/progress';
import type { GuidanceState } from '@/lib/guides/guidance';

export const PRODUCTION_LEAD_LIMIT = 3;

export interface ProductionLeadItem {
  id: string;
  /** The area the need belongs to ('Cast', 'Budget'). */
  label: string;
  /** What is missing, in a few words. */
  detail: string;
  /** The Production view that opens on the fix. */
  view: ProductionView;
  need: ProjectNeed;
}

/** A need whose fix is a Production view (a studio place on the production tab that names one). */
export function inProduction(need: ProjectNeed): boolean {
  return need.place.kind === 'studio' && need.place.tab === 'production' && !!need.place.view;
}

export function productionLead(
  needs: readonly ProjectNeed[],
  viewer: BrainViewer,
  options: { dismissed?: ReadonlySet<string>; guidance?: GuidanceState | null; limit?: number } = {},
): ProductionLeadItem[] {
  const controls: BrainControl[] = brainControls(needs, viewer, {
    dismissed: options.dismissed,
    guidance: options.guidance,
    limit: options.limit ?? PRODUCTION_LEAD_LIMIT,
    where: inProduction,
  });
  return controls.flatMap((c) => {
    const need = c.need;
    if (!need || need.place.kind !== 'studio' || !need.place.view) return [];
    return [{ id: need.id, label: need.label, detail: need.detail, view: need.place.view, need }];
  });
}
