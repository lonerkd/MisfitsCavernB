'use client';

// The guide's computation, shared: the viewer's guide profile and saved
// progress, the workflow that fits this project, and the computed view of
// its steps. GuidePanel renders it; the project brain (B3) reads the same
// view for its guide needs — one computation, so the panel and the brain
// can never tell two stories about where the guide stands.

import { useEffect, useMemo, useState } from 'react';
import { getMyCraftOn } from '@/lib/supabase/crew-management';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import type { ProjectSignals } from '@/lib/os/progress';
import {
  computeGuide, departmentOf, pickWorkflow, useGuideProgress, workflowById,
} from '@/lib/guides';

export function useGuideView(
  projectId: string,
  signals: ProjectSignals | null,
  opts: { isOwner: boolean; format: string | null; structure: string | null; userId: string | null; role: string | null },
) {
  const { prefs, loaded, save: savePrefs } = useUiPrefs();
  const { progress, loaded: progressLoaded, update } = useGuideProgress(projectId, opts.userId);
  const [craft, setCraft] = useState<string | null>(null);

  // On someone else's project, the guide follows your craft on it.
  useEffect(() => {
    if (opts.isOwner || !opts.userId) return;
    let alive = true;
    // Without it, the guide falls back to the owner's view of the work.
    getMyCraftOn(projectId, opts.userId).then((c) => { if (alive) setCraft(c); }, () => { if (alive) setCraft(null); });
    return () => { alive = false; };
  }, [opts.isOwner, projectId, opts.userId]);

  const profile = prefs.guide;
  const workflow = useMemo(
    () => workflowById(progress.workflow) ?? pickWorkflow(opts.format, profile?.experience ?? 'some', opts.isOwner),
    [progress.workflow, opts.format, profile?.experience, opts.isOwner],
  );
  const view = useMemo(
    () => (profile && signals
      ? computeGuide({ workflow, profile, signals, ticked: progress.done, structure: opts.structure, dept: departmentOf(craft ?? opts.role) })
      : null),
    [workflow, profile, signals, progress.done, opts.structure, craft, opts.role],
  );

  return { prefs, loaded, savePrefs, progress, progressLoaded, update, profile, workflow, view };
}
