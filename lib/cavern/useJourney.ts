'use client';

// Loads the active project's scenes for the cavern's journey: the chosen script's scenes and text (the most recently updated one until
// the person picks another), read the way the Scenes timeline reads them. No project, or a project with no scenes, is a status and not
// an error: the cave simply keeps following the player.
import { useCallback, useEffect, useState } from 'react';
import { useProject } from '@/lib/os/hooks';
import { listProjectScripts, loadScriptForTimeline } from '@/lib/supabase/audio';
import { useToast } from '@/components/ui/Toast';
import { loadReadingContext } from '@/lib/studio/reading-context';
import { journeyFromScenes, type Journey, type JourneyStatus } from './journey';
import { pickScript, readScriptChoice, saveScriptChoice } from './scriptChoice';

export interface ScriptOption { id: string; title: string }
export interface JourneyState {
  journey: Journey | null;
  status: JourneyStatus;
  /** The project's scripts, for the chooser; `scriptId` is the one the journey follows. */
  scripts: ScriptOption[];
  scriptId: string | null;
  chooseScript: (id: string) => void;
}

interface Loaded { projectId: string; wanted: string | null; journey: Journey | null; failed: boolean; scripts: ScriptOption[]; scriptId: string | null }

export function useJourney(): JourneyState {
  const { activeProject } = useProject();
  const projectId = activeProject?.id ?? null;
  const { toast } = useToast();
  const [chosen, setChosen] = useState<{ projectId: string; id: string } | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const wanted = chosen && chosen.projectId === projectId ? chosen.id : null;

  useEffect(() => {
    if (!projectId) return;
    let on = true;
    (async () => {
      let scripts: ScriptOption[] = [];
      let scriptId: string | null = null;
      try {
        scripts = (await listProjectScripts(projectId)).map((s) => ({ id: s.id, title: s.title || 'Untitled script' }));
        scriptId = pickScript(scripts.map((s) => s.id), wanted, readScriptChoice(projectId));
        const [script, context] = await Promise.all([
          scriptId ? loadScriptForTimeline(scriptId) : Promise.resolve({ content: null, scenes: [] }),
          scriptId ? loadReadingContext(scriptId) : Promise.resolve(undefined),
        ]);
        if (on) setLoaded({ projectId, wanted, journey: journeyFromScenes(script.scenes, script.content, context), failed: false, scripts, scriptId });
      } catch (e) {
        console.error('The cavern could not read the project scenes:', e);
        if (!on) return;
        setLoaded({ projectId, wanted, journey: null, failed: true, scripts, scriptId });
        toast('The cavern could not read the project’s scenes.', 'error');
      }
    })();
    return () => { on = false; };
  }, [projectId, wanted, toast]);

  const chooseScript = useCallback((id: string) => {
    if (!projectId) return;
    saveScriptChoice(projectId, id);
    setChosen({ projectId, id });
  }, [projectId]);

  const none = { journey: null, scripts: [], scriptId: null, chooseScript };
  if (!projectId) return { ...none, status: 'no-project' };
  if (!loaded || loaded.projectId !== projectId) return { ...none, status: 'loading' };
  const list = { scripts: loaded.scripts, scriptId: wanted ?? loaded.scriptId, chooseScript };
  if (loaded.wanted !== wanted) return { ...list, journey: null, status: 'loading' };
  if (loaded.failed) return { ...list, journey: null, status: 'failed' };
  return { ...list, journey: loaded.journey, status: loaded.journey ? 'ready' : 'no-scenes' };
}
