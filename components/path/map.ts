// The map of a project (creative core, workstream F; BACKLOG 3.80, plans/2026-12-19-creative-core.md): the Path drawn as a
// place. Each stage is a region, each milestone a place in it, the tools a stage opens are what you pick up there, and "you are
// here" is the project's own state (`project_state`, read through useProjectProgress). It is the same ProjectProgress every other
// part of the Path reads, so the map, the phase panel, the Next card and the brain can never disagree: the map only lays it out.
//
// It is for any kind of project. The stage names, the stages a format skips and the milestones it leaves out are the format's
// (`project_formats`, its companion packs and the project's own stages, composed in readSignals). The tools are the pack's: a
// pack that is not shot on a set does not see call sheets on its map unless the project adds a film pack beside it (decision 3),
// through the `pack` lens (`packLens`), which reads the pack's Studio shape by the same tool keys the Studio uses (creative core B). A
// project with no stages (Notes) has no map. Nothing here counts days or streaks, and nothing left behind is called late.

import type { Phase } from '@/lib/os/phases';
import { isPostView, type Place, type ProjectProgress, type ToolId } from '@/lib/os/progress';
import { shapeShows, type PackShape } from '@/lib/os/studio-sections';

/** What a pack shows and what it calls things, by Studio tool key (`production:schedule`, `library:boards`, `post:pipeline`). */
export interface MapPack {
  shows: (toolKey: string) => boolean;
  word?: (toolKey: string) => string | undefined;
}

export type PlaceState = 'done' | 'open' | 'not-for';
export type RegionState = 'behind' | 'here' | 'ahead';

export interface MapPlace {
  id: string;
  label: string;
  hint: string;
  place: Place;
  state: PlaceState;
  progress: { value: number; of: number } | null;
  /** The one place the project stands at now. */
  here: boolean;
}

export interface MapTool {
  id: ToolId;
  label: string;
  blurb: string;
  place: Place;
  /** Picked up: the tool is open to this project. */
  picked: boolean;
  /** Picked up before its stage because the work had already started. */
  early: boolean;
}

export interface MapRegion {
  id: Phase;
  label: string;
  index: number;
  state: RegionState;
  places: MapPlace[];
  tools: MapTool[];
  /** Places reached, of the places that apply ("not for this project" counts in neither). */
  reached: number;
  of: number;
}

export interface PathMapModel {
  regions: MapRegion[];
  hereIndex: number;
  /** The place the project stands at, if any is left in reach. */
  here: { region: number; placeId: string; label: string } | null;
}

/**
 * The key the Studio lists a place's tool under (lib/os/studio-sections `sectionTools`), or null for a place every project has
 * (the project page, the editor, the portfolio, Studio Home).
 */
export function placeToolKey(place: Place): string | null {
  if (place.kind !== 'studio') return null;
  switch (place.tab) {
    case 'overview': return null;
    case 'share': return 'share';
    case 'library': return `library:${place.section ?? 'references'}`;
    case 'post':
      if (place.view) return `post:${place.view}`;
      return `post:${place.section ?? 'review'}`;
    case 'story':
      if (place.view === 'story' || place.view === 'world') return place.view;
      return place.section === 'characters' ? 'characters' : place.section === 'scenes' ? 'scenes' : 'story';
    case 'production': {
      if (place.section === 'print') return 'office:print';
      const view = place.view;
      if (!view) return null;
      if (view === 'story' || view === 'world') return view;
      return isPostView(view) ? `post:${view}` : `production:${view}`;
    }
  }
}

/** The lens of a project's Studio shape (its format with its companion packs, `shapeForProject`): what it shows, in its words. */
export function packLens(shape: PackShape): MapPack {
  return { shows: (key) => shapeShows(shape, key), word: (key) => shape.words.tools[key] };
}

/** Does the pack show what lives at this place? With no pack lens (not loaded, or none yet), everything shows. */
export function packShows(pack: MapPack | null | undefined, place: Place): boolean {
  const key = placeToolKey(place);
  return !pack || !key || pack.shows(key);
}

/** The map of a project, or null for a project with no stages. */
export function pathMap(progress: ProjectProgress, pack?: MapPack | null): PathMapModel | null {
  if (!progress.phased || !progress.phases.length) return null;
  const hereIndex = progress.currentIndex;

  // Where the project stands: the first step still open in its current stage, else the first left open behind it. Ahead of the
  // current stage nothing is "here": the owner moves the project on, the map does not.
  const openIn = (i: number) => progress.phases[i]?.milestones.find((m) => !m.done && !m.notFor) ?? null;
  let here: PathMapModel['here'] = null;
  const nowStep = openIn(hereIndex);
  if (nowStep) here = { region: hereIndex, placeId: nowStep.id, label: nowStep.label };
  else {
    for (let i = 0; i < hereIndex; i++) {
      const behind = openIn(i);
      if (behind) { here = { region: i, placeId: behind.id, label: behind.label }; break; }
    }
  }

  const regions: MapRegion[] = progress.phases.map((phase, index) => {
    const places: MapPlace[] = phase.milestones.map((m) => ({
      id: m.id,
      label: m.label,
      hint: m.hint,
      place: m.place,
      state: m.notFor ? 'not-for' : m.done ? 'done' : 'open',
      progress: m.progress,
      here: !!here && here.region === index && here.placeId === m.id,
    }));
    const tools: MapTool[] = progress.tools
      .filter((t) => t.phaseIndex === index && packShows(pack, t.place))
      .map((t) => {
        const key = placeToolKey(t.place);
        return {
          id: t.id,
          label: (key && pack?.word?.(key)) || t.label,
          blurb: t.blurb,
          place: t.place,
          picked: t.unlocked,
          early: t.early,
        };
      });
    const applies = places.filter((p) => p.state !== 'not-for');
    return {
      id: phase.id,
      label: phase.label,
      index,
      state: index < hereIndex ? 'behind' : index === hereIndex ? 'here' : 'ahead',
      places,
      tools,
      reached: applies.filter((p) => p.state === 'done').length,
      of: applies.length,
    };
  });

  return { regions, hereIndex, here };
}

/** One line for a region, said plainly: what is reached, never what is "late". */
export function regionLine(region: MapRegion): string {
  if (!region.of) return region.tools.length ? 'Nothing to prove here' : 'Nothing here for this project';
  if (region.reached === region.of) return `All ${region.of} ${region.of === 1 ? 'place' : 'places'} reached`;
  if (region.state === 'ahead') return `${region.of} ${region.of === 1 ? 'place' : 'places'} ahead`;
  return `${region.reached} of ${region.of} reached`;
}
