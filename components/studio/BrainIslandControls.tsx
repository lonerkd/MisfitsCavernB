'use client';

// The island's brain controls, computed where the Studio's data lives.
// This sits inside <StudioProvider>, assembles the one needs-read (B0)
// from the same hooks Readiness reads — the scene graph, plus the casting
// pipeline — derives the controls B2 takes from it for this viewer, and
// reports them up to the Studio page, which publishes them on the island
// ahead of its route-static actions. Quiet when the brain is quiet: when
// nothing is actionable for this viewer it reports an empty list and the
// island keeps its static controls. The extended domains whose assembly
// lives in their own views (paperwork, budget, brief, guide) are not fed
// in here yet — the read takes what this tree loads, and they can join
// the same input when their views' assembly is shared.

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useBreakdown } from '@/lib/breakdown';
import { brainControls, projectNeeds, type BrainControl, type BrainViewer, type ProjectNeedsInput } from '@/lib/brain';
import { dateOfDayMap } from '@/lib/film/dates';
import { placeResolver } from '@/lib/film/places';
import type { StudioTab } from '@/lib/os/progress';
import { effectiveOwner, useViewAs } from '@/lib/os/viewAs';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { locationKey, useCallSheets, useCastings, useProjectLocations, useShootDays } from '@/lib/studio';
import { listAllCandidates } from '@/lib/supabase/casting';
import { useStudio } from './StudioContext';

export function BrainIslandControls({ shownTabs, onControls }: {
  /** The Studio tabs this page can open. A control whose fix place sits on a hidden tab goes nowhere, so it is not offered. */
  shownTabs: ReadonlySet<StudioTab>;
  onControls: (controls: BrainControl[]) => void;
}) {
  const { project, scenes, shots, mediaByScene, castOf, doubtfulSceneOrdinals, isOwner } = useStudio();
  const bd = useBreakdown(project.id);
  const castings = useCastings(project.id);
  const sheets = useCallSheets(project.id);
  const locations = useProjectLocations(project.id);
  const shootDays = useShootDays(project.id);
  const { caps } = useMyCapabilities(project.id);
  const mode = useViewAs(project.id);

  // The casting pipeline (the read's casting domain): one fetch per
  // project, the same one the casting board makes. A failed read leaves
  // the domain out of the read rather than guessing at it.
  const [candidates, setCandidates] = useState<ProjectNeedsInput['candidates']>(undefined);
  useEffect(() => {
    let alive = true;
    listAllCandidates(project.id).then(
      (rows) => { if (alive) setCandidates(rows); },
      () => { if (alive) setCandidates([]); },
    );
    return () => { alive = false; };
  }, [project.id]);

  // The read's input, assembled exactly as Readiness assembles its own —
  // the island and the Readiness view can never disagree about a scene.
  const input: ProjectNeedsInput = useMemo(() => {
    const elementsByScene: ProjectNeedsInput['elementsByScene'] = new Map();
    for (const t of bd.tags.rows) {
      const e = bd.elementById.get(t.element_id);
      if (!e) continue;
      const list = elementsByScene.get(t.scene_id) ?? [];
      list.push({ name: e.name, status: e.status });
      elementsByScene.set(t.scene_id, list);
    }
    const shotsByScene = new Map<string, number>();
    for (const sh of shots.rows) shotsByScene.set(sh.scene_id, (shotsByScene.get(sh.scene_id) ?? 0) + 1);
    const refsByScene = new Map(Array.from(mediaByScene.entries()).map(([id, list]) => [id, list.length]));
    const dateOfDay = dateOfDayMap(shootDays.rows, sheets.rows);
    const locationMap = new Map(locations.rows.map((l) => [locationKey(l.name), { status: l.status, permit: l.permit }]));
    const doubtfulSceneIds = new Set(scenes.rows.filter((sc) => sc.ordinal != null && doubtfulSceneOrdinals.has(sc.ordinal)).map((sc) => sc.id));
    return {
      cast: new Set(castings.rows.map((c) => c.character_name.toUpperCase())),
      castOf, placeOf: placeResolver(locations.rows),
      elementsByScene, shotsByScene, refsByScene, dateOfDay,
      locations: locationMap, doubtfulScenes: doubtfulSceneIds,
      candidates,
    };
  }, [bd.tags.rows, bd.elementById, shots.rows, mediaByScene, sheets.rows, shootDays.rows, castings.rows, locations.rows, castOf, doubtfulSceneOrdinals, scenes.rows, candidates]);

  // Who is looking: the database's capabilities (the previewed role's,
  // while the owner previews one), and ownership as the preview sees it —
  // previewing as crew must not surface the owner's own needs.
  const viewer: BrainViewer = useMemo(
    () => ({ capabilities: caps, isOwner: effectiveOwner(isOwner, mode) }),
    [caps, isOwner, mode],
  );

  const controls = useMemo(
    () => brainControls(projectNeeds(scenes.rows, input).needs, viewer, {
      where: (need) => {
        const place = need.place;
        return place.kind !== 'studio' || shownTabs.has(place.tab);
      },
    }),
    [scenes.rows, input, viewer, shownTabs],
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
