'use client';

import { useEffect, useState } from 'react';
import { arcBeatsByScene, listLinkedArcBeats, type LinkedArcBeat } from './arcs';

const NONE = new Map<string, LinkedArcBeat[]>();

/** scene id → the character arc beats that name it by id (BACKLOG 3.79), shared by every passport on the page. */
export function useArcBeatsByScene(projectId: string | null | undefined): Map<string, LinkedArcBeat[]> {
  const [state, setState] = useState<{ for: string; byScene: Map<string, LinkedArcBeat[]> } | null>(null);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    // A failed read shows no Arcs chip: the passport is a summary, and the Characters tab says when arcs could not be read.
    listLinkedArcBeats(projectId).then((rows) => { if (live) setState({ for: projectId, byScene: arcBeatsByScene(rows) }); }, () => {});
    return () => { live = false; };
  }, [projectId]);
  return state && state.for === projectId ? state.byScene : NONE;
}
