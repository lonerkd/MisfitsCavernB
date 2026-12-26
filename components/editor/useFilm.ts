'use client';

// What the editor reads from the film graph and the suite for the open script: the reader's corrections, the project's
// places, characters, shoot days and scene states, the script's line overrides, the writer's own memory, and what the rest
// of the suite knows as priors for the reader (lib/scriptos/suite-priors.ts). All reads; none writes.

import { useEffect } from 'react';
import { useCharacters, useReadingCorrections, useProjectLocations, useLineOverrides, useReadingMemory, useSuitePriors, useSceneStates, useShootDays } from '@/lib/studio';

export function useFilm({ scriptId, scriptProjectId, activeProjectId, userId, toast }: {
  scriptId: string | null | undefined;
  /** The open script's project (what the graph reads follow). */
  scriptProjectId: string | null | undefined;
  /** The session's active project (what the places follow). */
  activeProjectId: string | null | undefined;
  userId: string | null | undefined;
  toast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const corrections = useReadingCorrections(scriptProjectId ?? null);
  const locations = useProjectLocations(activeProjectId ?? null);
  const lineOverrides = useLineOverrides(scriptId ?? null);
  const { writerMemory, refresh: refreshWriterMemory } = useReadingMemory(userId ?? null);
  const suitePriors = useSuitePriors(scriptProjectId ?? null, scriptId ?? null);
  useEffect(() => {
    if (suitePriors.failed) toast(`Could not load part of what the project knows (${suitePriors.failed}), so the script may be read without it`, 'error');
  }, [suitePriors.failed, toast]);
  const shootDays = useShootDays(scriptProjectId ?? null);
  const projectCharacters = useCharacters(scriptProjectId ?? null);
  const sceneStates = useSceneStates(scriptProjectId ?? null);
  return { corrections, locations, lineOverrides, writerMemory, refreshWriterMemory, suitePriors, shootDays, projectCharacters, sceneStates };
}
