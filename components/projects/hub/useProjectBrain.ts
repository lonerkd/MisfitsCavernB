'use client';

// The project brain on the hub (Project Brain B3): assemble the one
// needs-read for this project (lib/brain/assemble), draw its cavern
// (lib/brain/cavern) and run the decision rules for this viewer
// (lib/brain/rank) — so the hub's picture, and every other surface that
// reads the brain, agree about what the project needs. The read refreshes
// when the caller-held extras change (the brief's answers, the guide's
// view — passed as a key) and when the window refocuses, the same beat the
// brief itself reloads on.

import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchBrainInput, type BrainExtras, type BrainViewerContext } from '@/lib/brain/assemble';
import { cavernRooms, domainsRead, type CavernRoom } from '@/lib/brain/cavern';
import { useBrainMemory, type BrainDecision } from '@/lib/brain/memory';
import { projectNeeds, type ProjectNeeds } from '@/lib/brain/needs';
import { recommend, type Recommendations } from '@/lib/brain/rank';
import { useGuidance } from '@/lib/guides/useGuidance';
import { useCurrentUser } from '@/lib/os';
import { useMyCapabilities } from '@/lib/roles/capabilities';

export interface ProjectBrain {
  /** The read has not landed for this project yet (or could not be gathered). */
  loading: boolean;
  read: ProjectNeeds | null;
  /** The cavern's rooms; null until the read lands. */
  rooms: CavernRoom[] | null;
  /** What surfaces for this viewer, ranked — quiet when nothing does. */
  next: Recommendations;
  /** This viewer's own decision log on the project (their memory, layer 2). */
  decisions: BrainDecision[];
  /** Dismiss a need into the viewer's memory — it stops surfacing for them. Throws when the save fails. */
  dismiss: (needId: string) => Promise<void>;
  /** Take a decision back — the need can surface for this viewer again. Throws when the save fails. */
  clearDecision: (needId: string) => Promise<void>;
}

const QUIET: Recommendations = { items: [], quiet: true };

export function useProjectBrain(
  projectId: string,
  opts: { isOwner: boolean; extras?: BrainExtras; extrasKey?: string; viewer?: BrainViewerContext; guidanceOff?: boolean },
): ProjectBrain {
  const caps = useMyCapabilities(projectId);
  const { user } = useCurrentUser();
  const memory = useBrainMemory(projectId, user?.id ?? null);
  // The latest extras, for the fetch below and its focus refreshes; synced
  // in an effect (never during render), declared before the fetch effect
  // so a changed key fetches with the changed extras.
  const extrasRef = useRef(opts.extras);
  useEffect(() => { extrasRef.current = opts.extras; }, [opts.extras]);
  const viewerRef = useRef(opts.viewer);
  useEffect(() => { viewerRef.current = opts.viewer; }, [opts.viewer]);
  const [fetched, setFetched] = useState<{ projectId: string; read: ProjectNeeds | null; rooms: CavernRoom[] | null } | null>(null);
  const extrasKey = opts.extrasKey ?? '';

  useEffect(() => {
    let alive = true;
    const run = async () => {
      const assembly = await fetchBrainInput(projectId, { ...extrasRef.current, viewer: viewerRef.current });
      if (!alive) return;
      if (!assembly) {
        setFetched({ projectId, read: null, rooms: null });
        return;
      }
      const read = projectNeeds(assembly.scenes, assembly.input);
      setFetched({ projectId, read, rooms: cavernRooms(read.needs, domainsRead(assembly.input)) });
    };
    void run();
    const onFocus = () => void run();
    window.addEventListener('focus', onFocus);
    return () => { alive = false; window.removeEventListener('focus', onFocus); };
  }, [projectId, extrasKey]);

  const mine = fetched?.projectId === projectId ? fetched : null;
  const read = mine?.read ?? null;

  // The rooms stay the project's truth (a room is marked whoever can fix
  // it); the ranking is the viewer's — and their memory rides on it: a
  // need they dismissed never surfaces for them again.
  const { state: guidance } = useGuidance(projectId, opts.guidanceOff ?? false);
  const next = useMemo(
    () => (read && !caps.loading
      ? recommend(read.needs, { capabilities: caps.caps, isOwner: opts.isOwner }, { dismissed: memory.dismissed, guidance })
      : QUIET),
    [read, caps.loading, caps.caps, opts.isOwner, memory.dismissed, guidance],
  );

  return {
    loading: !mine, read, rooms: mine?.rooms ?? null, next,
    decisions: memory.decisions, dismiss: memory.dismiss, clearDecision: memory.clear,
  };
}
