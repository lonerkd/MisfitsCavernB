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

/** The same for a Studio tab that is not Production: a step whose place is that tab (and, when named, that section). Story's
 *  scenes, Post and Share carry steps that point at the tab itself, not at a Production view. */
export function stepForTab(view: GuideView | null, tab: 'story' | 'post' | 'share', section?: string): GuideStep | null {
  if (!view) return null;
  const here = (s: GuideStep) => !s.done && s.place.kind === 'studio' && s.place.tab === tab && (section === undefined || s.place.section === section);
  if (view.next && here(view.next)) return view.next;
  for (const ph of view.phases) {
    const hit = ph.steps.find(here);
    if (hit) return hit;
  }
  return null;
}

/** The brief's structure answer as the guide takes it (the hub passes the same), so a tool's note and the Path never differ by it. */
export function structureAnswer(answers: Record<string, unknown> | null | undefined): string | null {
  const v = answers?.structure;
  return typeof v === 'string' ? v : null;
}
