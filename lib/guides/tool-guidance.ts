// P3 (backlog 3.58): the guide's step that belongs to the tool a person has open. Pure, so the Production tab, the tests and
// any later tab read it the same way. A step belongs to a tool when its place is that Production view; the step shown is the
// guide's own next step when it lives here, else the first open one that does (so a tool never shows a step the guide has
// already moved past, and never one that ticks itself from the data without the person doing anything).
import type { GuideView, GuideStep } from './engine';

export function stepForTool(view: GuideView | null, productionView: string): GuideStep | null {
  if (!view) return null;
  const here = (s: GuideStep) => !s.done && s.place.kind === 'studio' && s.place.tab === 'production' && s.place.view === productionView;
  if (view.next && here(view.next)) return view.next;
  for (const ph of view.phases) {
    const hit = ph.steps.find(here);
    if (hit) return hit;
  }
  return null;
}
