'use client';

// The one stored structure choice per project (story_interviews.structure_id), shared by
// the editor's Outline coverage check and the story interview (BACKLOG 3.25 / 3.26).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { getInterview, saveStructure } from '@/lib/supabase/story';
import { answeredCount } from './interview';
import { formOf, type CreativeForm } from './forms';

export interface StoryChoice {
  projectId: string | null;
  /** The project's creative form (from its format): which structures and interview questions it is offered. */
  form: CreativeForm;
  loaded: boolean;
  /** Why the choice could not be read; null otherwise. */
  error: string | null;
  retry: () => void;
  /** The stored structure id; null when the project has no interview row (or none could be read). */
  stored: string | null;
  /** What this screen shows: a pick that could not be saved stays on screen as a preview. */
  shown: string | null;
  /** True when what is shown is not what is stored. */
  unsaved: boolean;
  /** Whether any interview question had an answer when it was read or last saved. */
  answered: boolean;
  /** Pick a structure and save it. Rejects when it could not be saved. */
  choose: (id: string) => Promise<void>;
  /** The interview saved answers (and perhaps the first structure) itself. */
  noteSaved: (saved: { structureId?: string; answered: boolean }) => void;
}

type State = { pid: string | null; loaded: boolean; error: string | null; stored: string | null; picked: string | null; answered: boolean };
const blank = (pid: string | null): State => ({ pid, loaded: false, error: null, stored: null, picked: null, answered: false });

/** `format` is the project's format name (`project_type`); without one, every structure is offered and film's questions are asked. */
export function useStoryChoice(projectId: string | null, format?: string | null): StoryChoice {
  const [state, setState] = useState<State>(() => blank(projectId));
  // A switch of project never shows the last project's choice.
  const s = state.pid === projectId ? state : blank(projectId);

  const { toast } = useToast();
  const [attempt, setAttempt] = useState(0);
  const current = useRef(projectId);
  useLayoutEffect(() => { current.current = projectId; }, [projectId]);

  const patch = useCallback((change: (prev: State) => Partial<State>) => {
    setState((prev) => {
      // A read or save that finishes after a switch of project changes nothing.
      if (current.current !== projectId) return prev;
      const base = prev.pid === projectId ? prev : blank(projectId);
      return { ...base, ...change(base) };
    });
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    getInterview(projectId).then(
      (r) => { if (alive) patch(() => ({ loaded: true, error: null, stored: r?.structureId ?? null, answered: !!r && answeredCount(r.answers) > 0 })); },
      // Unread is not "never started": loaded stays false, so nothing is offered or defaulted over it.
      (e) => {
        if (!alive) return;
        console.error('Could not read the story structure:', e);
        patch(() => ({ error: e instanceof Error ? e.message : 'unknown error' }));
        toast('Could not load the story structure. Retry from the Outline or the interview.', 'error');
      },
    );
    return () => { alive = false; };
  }, [projectId, patch, toast, attempt]);

  const retry = useCallback(() => {
    patch(() => ({ error: null }));
    setAttempt((n) => n + 1);
  }, [patch]);

  const choose = useCallback(async (id: string) => {
    patch(() => ({ picked: id }));
    if (!projectId) throw new Error('This script is not part of a project');
    await saveStructure(projectId, id);
    patch((prev) => ({ stored: id, picked: prev.picked === id ? null : prev.picked }));
  }, [projectId, patch]);

  const noteSaved = useCallback((saved: { structureId?: string; answered: boolean }) => {
    patch((prev) => ({ stored: saved.structureId ?? prev.stored, answered: saved.answered }));
  }, [patch]);

  const shown = s.picked ?? s.stored;
  const form = formOf(format);
  return { projectId, form, loaded: s.loaded, error: s.error, retry, stored: s.stored, shown, unsaved: s.picked !== null && s.picked !== s.stored, answered: s.answered, choose, noteSaved };
}
