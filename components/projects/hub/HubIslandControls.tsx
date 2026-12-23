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
import { whyLine } from '@/lib/brain/why';
import { useToast } from '@/components/ui/Toast';
import type { Recommendations } from '@/lib/brain/rank';
import type { BrainSuggestion } from '@/lib/brain/suggest';
import { usePillStage } from '@/lib/os/PillContext';
import { placeHref } from '@/lib/os/progress';

export function HubIslandControls({ projectId, title, accent, next, suggestions = [], isOwner = false }: {
  /** Ownership as the viewer sees it (previewing a role included), for the "Why this?" sentence. */
  isOwner?: boolean;
  projectId: string;
  title: string;
  accent?: string | null;
  /** The hub brain's ranked next-ups for this viewer (useProjectBrain's `next`). */
  next: Recommendations;
  /** The suggestion lane for this viewer (D-2) — offers ride under the needs, in the slots they leave free. */
  suggestions?: BrainSuggestion[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const items = next.items.slice(0, ISLAND_BRAIN_LIMIT);
  const offers = suggestions.slice(0, ISLAND_BRAIN_LIMIT - items.length);
  usePillStage(items.length === 0 && offers.length === 0 ? null : {
    module: 'project',
    title,
    ...(accent ? { accent } : {}),
    // Jumps, not controls: go fix this. No deck letter key — W is the Map
    // now, and the letter keys belong to contextual zone controls; a jump is
    // pressed, or reached with the arrows and Enter.
    jumps: [
      // Each need is followed by a second pill button that says why it is offered (as on the Studio island).
      ...items.flatMap((need) => [
        { id: `need:${need.id}`, label: need.detail, onClick: () => { router.push(placeHref(need.place, projectId)); } },
        { id: `need:${need.id}:why`, label: 'Why this?', onClick: () => { toast(whyLine(need, { isOwner }), 'info'); } },
      ]),
      ...offers.map((s) => ({
        id: `suggestion:${s.id}`,
        label: s.label,
        onClick: () => { router.push(placeHref(s.place, projectId)); },
      })),
    ],
  });
  return null;
}
