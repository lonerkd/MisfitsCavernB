'use client';

// Guidance, resolved for one viewer on one project (WF-1): the pure
// state in lib/guides/guidance, fed from the viewer's account prefs
// (ui_prefs.guidance, via useUiPrefs) and the project's own switch
// (projects.settings.guidanceOff, which the caller reads off the
// project it already holds). The writers for the viewer's own switches
// ride along; the project's switch is the owner's and is written where
// the owner acts (the guide panel, via setProjectGuidanceOff).

import { useMemo } from 'react';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { useToast } from '@/components/ui/Toast';
import {
  resolveGuidance, withProjectMuted, type GuidanceState,
} from './guidance';

export function useGuidance(projectId: string, projectOff: boolean): {
  state: GuidanceState;
  /** Guidance off everywhere, for this viewer — or back on. */
  setAccountOff: (off: boolean) => void;
  /** This project's pushes muted for this viewer — or unmuted. */
  setMuted: (muted: boolean) => void;
} {
  const { prefs, save } = useUiPrefs();
  const { toast } = useToast();
  const failed = () => toast('Could not save your guidance choice. Try again in a moment.', 'error');
  const state = useMemo(
    () => resolveGuidance(prefs.guidance, projectOff, projectId),
    [prefs.guidance, projectOff, projectId],
  );
  return {
    state,
    setAccountOff: (off) => { save({ guidance: { ...prefs.guidance, off } }).catch(failed); },
    setMuted: (muted) => { save({ guidance: withProjectMuted(prefs.guidance, projectId, muted) }).catch(failed); },
  };
}
