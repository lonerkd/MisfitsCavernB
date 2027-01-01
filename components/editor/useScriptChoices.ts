'use client';

// The screenplays to pick from (titles only: a long script is never read to fill a list). Relists when the
// project, the open script or its title changes, so a rename shows in the picker without a reload. The
// cancelled flag keeps a slow answer for the previous project from overwriting the current list.

import { useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { listScriptChoices, type ScriptChoice } from '@/lib/scriptos/storage';

export function useScriptChoices(p: {
  projectId: string | undefined;
  openScriptId: string | undefined;
  openScriptTitle: string | undefined;
}) {
  const { projectId, openScriptId, openScriptTitle } = p;
  const { toast } = useToast();
  const [scriptChoices, setScriptChoices] = useState<ScriptChoice[]>([]);

  useEffect(() => {
    let cancelled = false;
    listScriptChoices(projectId)
      .then((c) => { if (!cancelled) setScriptChoices(c); })
      .catch(() => {
        if (cancelled) return;
        setScriptChoices([]);
        toast('Could not load the screenplay list. Try again.', 'error');
      });
    return () => { cancelled = true; };
  }, [projectId, openScriptId, openScriptTitle, toast]);

  return { scriptChoices };
}
