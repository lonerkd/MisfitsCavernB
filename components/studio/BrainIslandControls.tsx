'use client';

// The island's brain controls, from the one shared assembly. This sits
// inside <StudioProvider> and runs the project brain's needs-read the
// same way every other surface does — lib/brain/assemble gathers all
// six domains (scenes, casting, paperwork, budget, brief, guide) — then
// derives the controls B2 takes from it for this viewer and reports
// them up to the Studio page, which publishes them on the island ahead
// of its route-static actions. One assembly for the island, the hub
// and Home: the surfaces can no longer argue from private subsets of
// the project. The read refreshes when the page regains focus, the
// same beat the hub's brain runs on. Quiet when the brain is quiet:
// when nothing is actionable for this viewer it reports an empty list
// and the island keeps its static controls.
//
// Contextual, not preset: Studio offers only the needs Studio itself
// can open — a fix place on one of its shown tabs. A need whose fix
// lives elsewhere (the brief is answered on the hub, a guide step may
// live in the editor) is NOT offered here: the page's navigator can
// only switch Studio tabs, so such a control rendered, took the jump
// key, and did nothing (owner, Dec 3 2026 — both pills on his deck
// were brief needs, and both were dead). Those needs are offered on
// the hub instead (HubIslandControls), the one surface that can open
// every fix place. The gate runs before the deck's limit, so a need
// Studio cannot open never eats one of its two slots.
//
// The viewer's own memory rides along (Global Brain layer 2): the needs
// this person has dismissed — read from their decision log, the
// database's, so it is the same on every device — never become controls,
// and every control carries the way to dismiss its need into that log.
// The memory belongs to the signed-in person, not the previewed role:
// previewing as crew must not read (or write) the crew member's log.

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { whyLine } from '@/lib/brain/why';
import { brainControls, breakdownSuggestions, ISLAND_BRAIN_LIMIT, projectNeeds, stripboardSuggestion, suggestionControls, useBrainMemory, type BrainControl, type BrainSuggestion, type BrainViewer } from '@/lib/brain';
import { useBreakdown, useBreakdownMemory } from '@/lib/breakdown';
import { suggestForProject } from '@/lib/breakdown/disperse';
import { proposeBoard } from '@/lib/studio/stripboard-proposal';
import { useGuidance } from '@/lib/guides/useGuidance';
import { fetchBrainInput, type BrainAssembly } from '@/lib/brain/assemble';
import { useCurrentUser } from '@/lib/os/hooks';
import type { StudioTab } from '@/lib/os/progress';
import { effectiveOwner, useViewAs } from '@/lib/os/viewAs';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from './StudioContext';

export function BrainIslandControls({ shownTabs, onControls }: {
  /** The Studio tabs this page can open. A control whose fix place sits on a hidden tab goes nowhere, so it is not offered. */
  shownTabs: ReadonlySet<StudioTab>;
  onControls: (controls: BrainControl[]) => void;
}) {
  const { project, userId, isOwner, scenes, sceneLines, castOf, doubtfulSceneOrdinals } = useStudio();
  const { caps } = useMyCapabilities(project.id);
  const mode = useViewAs(project.id);
  const me = useCurrentUser().user;
  const role = me?.role ?? null;
  const { toast } = useToast();
  const memory = useBrainMemory(project.id, me?.id ?? null);
  const dismissNeed = memory.dismiss;

  // Who is looking: the database's capabilities (the previewed role's,
  // while the owner previews one), and ownership as the preview sees it —
  // previewing as crew must not surface the owner's own needs.
  const viewer: BrainViewer = useMemo(
    () => ({ capabilities: caps, isOwner: effectiveOwner(isOwner, mode) }),
    [caps, isOwner, mode],
  );

  // The shared assembly, gathered for this project and this viewer (the
  // guide domain is computed for them). A failed assembly is no read at
  // all — the island simply keeps its static controls.
  const [assembly, setAssembly] = useState<BrainAssembly | null>(null);
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const gathered = await fetchBrainInput(project.id, {
        viewer: { userId, isOwner: effectiveOwner(isOwner, mode), role },
      }, { shared: true });
      if (alive) setAssembly(gathered);
    };
    void run();
    const onFocus = () => void run();
    window.addEventListener('focus', onFocus);
    return () => { alive = false; window.removeEventListener('focus', onFocus); };
  }, [project.id, userId, isOwner, mode, role]);

  const { state: guidance } = useGuidance(project.id, project.settings?.guidanceOff === true);

  // The suggestion lane (D-2): what the script offers, computed from the
  // same data the surfaces themselves use — the breakdown's dispersal
  // over the Studio's scene lines, and the stripboard proposal over the
  // assembly's rows while no board has started. Offers, not blockers:
  // they fill only the deck slots the needs leave free.
  const bd = useBreakdown(project.id);
  const bdMemory = useBreakdownMemory(project.id);
  const lane = useMemo(() => {
    const out: BrainSuggestion[] = [];
    if (assembly && !assembly.strip.started) {
      const offer = stripboardSuggestion(proposeBoard(assembly.strip.scenes, undefined, assembly.strip.placeOf));
      if (offer) out.push(offer);
    }
    if (bd.status === 'ready' && scenes.status === 'ready') {
      const dispersalScenes = scenes.rows.map((row) => {
        const lines = sceneLines.get(row.id) ?? [];
        return {
          id: row.id,
          actionText: lines.filter((l) => l.type === 'action').map((l) => l.text).join('\n'),
          characters: castOf(row),
          confidence: row.ordinal != null && doubtfulSceneOrdinals.has(row.ordinal) ? 40 : undefined,
        };
      });
      out.push(...breakdownSuggestions(suggestForProject({
        scenes: dispersalScenes,
        elements: bd.elements.rows,
        categories: bd.categories.rows,
        tags: bd.tags.rows,
        dismissed: bd.dismissed,
        memory: bdMemory,
      })));
    }
    return out;
  }, [assembly, bd, scenes, sceneLines, castOf, doubtfulSceneOrdinals, bdMemory]);

  const controls = useMemo(
    () => {
      if (!assembly) return [];
      const needs = brainControls(projectNeeds(assembly.scenes, assembly.input).needs, viewer, {
        dismissed: memory.dismissed,
        guidance,
        // Only what Studio can open: a Studio place on a shown tab. Any
        // other place (the hub's brief, the editor) is another surface's
        // context — offered there, never rendered dead here.
        where: (need) => {
          const place = need.place;
          return place.kind === 'studio' && shownTabs.has(place.tab);
        },
      }).map((c) => ({
        ...c,
        why: whyLine(c.need!, viewer),
        dismiss: () => {
          dismissNeed(c.need!.id).catch(() => toast('Could not save that dismissal — the need will stay for now.', 'error'));
        },
      }));
      const offers = suggestionControls(lane, {
        dismissed: memory.dismissed,
        limit: ISLAND_BRAIN_LIMIT - needs.length,
      }).map((c) => ({
        ...c,
        dismiss: () => {
          dismissNeed(c.suggestion!.id).catch(() => toast('Could not save that dismissal — the offer will stay for now.', 'error'));
        },
      }));
      return [...needs, ...offers];
    },
    [assembly, viewer, shownTabs, memory.dismissed, dismissNeed, toast, guidance, lane],
  );

  // Report only when the visible shape changes (the usePillStage idiom).
  // The controls are data — the page binds their navigation with its own
  // current handler — so a report can never go stale.
  const shown = JSON.stringify(controls.map((c) => [c.id, c.label]));
  const latest = useEffectEvent(() => controls);
  useEffect(() => { onControls(latest()); }, [shown, onControls]);
  useEffect(() => () => onControls([]), [onControls]);

  return null;
}
