'use client';

// The hub's island controls: the project brain's next-ups, published on
// the island from the project's home. The hub is the one surface that
// can open every fix place — the brief is answered on this very page,
// Studio and the editor are a route away — so the needs the Studio
// deck must refuse (their fix lives here, not there) are offered here,
// where they work. Contextual, not preset (owner, Dec 3 2026): the
// actions are whatever this project's read says is next for this
// viewer — the same ranked list the cavern above draws its next-up
// line from, so the page and the island can never disagree — and when
// the brain is quiet the hub publishes nothing and the island keeps
// its route face.

import { useRouter } from 'next/navigation';
import { ISLAND_BRAIN_LIMIT } from '@/lib/brain';
import type { Recommendations } from '@/lib/brain/rank';
import type { BrainSuggestion } from '@/lib/brain/suggest';
import { usePillStage } from '@/lib/os/PillContext';
import { placeHref } from '@/lib/os/progress';

export function HubIslandControls({ projectId, title, accent, next, suggestions = [] }: {
  projectId: string;
  title: string;
  accent?: string | null;
  /** The hub brain's ranked next-ups for this viewer (useProjectBrain's `next`). */
  next: Recommendations;
  /** The suggestion lane for this viewer (D-2) — offers ride under the needs, in the slots they leave free. */
  suggestions?: BrainSuggestion[];
}) {
  const router = useRouter();
  const items = next.items.slice(0, ISLAND_BRAIN_LIMIT);
  const offers = suggestions.slice(0, ISLAND_BRAIN_LIMIT - items.length);
  usePillStage(items.length === 0 && offers.length === 0 ? null : {
    module: 'project',
    title,
    ...(accent ? { accent } : {}),
    actions: [
      ...items.map((need, i) => ({
        id: `need:${need.id}`,
        label: need.detail,
        // The lead next-up takes the jump key, the deck's fixed key for
        // "go to the thing that matters most here" — the same claim the
        // Studio deck's lead brain control makes.
        ...(i === 0 ? { slot: 'jump' as const } : {}),
        onClick: () => { router.push(placeHref(need.place, projectId)); },
      })),
      ...offers.map((s, i) => ({
        id: `suggestion:${s.id}`,
        label: s.label,
        // An offer leads only when no need does — it is the most
        // important thing here exactly when nothing is blocked.
        ...(items.length === 0 && i === 0 ? { slot: 'jump' as const } : {}),
        onClick: () => { router.push(placeHref(s.place, projectId)); },
      })),
    ],
  });
  return null;
}
