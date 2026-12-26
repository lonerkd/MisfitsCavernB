'use client';

// P3 (backlog 3.58): the guide's step for the tool you have open, said at the top of that tool: what to do, the one thing worth
// knowing, and the way to be done with it. It reads the same guide view as the Path's Next card, so the two never disagree.
// Controlled like the rest of the guided pass: nothing shows when guidance is off (yours or the project's) or muted for this
// project, "Not now" hides it until you come back to the tool, and "I did this" ticks a hand-ticked step. A step that ticks
// itself from the data gets no button: the work is the answer.

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useStudio } from '@/components/studio/StudioContext';
import { useProgressContext } from '@/components/progress/LockedTool';
import { useCurrentUser } from '@/lib/os';
import { useGuidance } from '@/lib/guides/useGuidance';
import { stepForTab, stepForTool, structureAnswer } from '@/lib/guides/tool-guidance';
import { useProjectBrief } from '@/lib/brief';
import { useGuideView } from './useGuideView';
import g from './guides.module.css';

/** A Production view (`view`), or another Studio tab (`tab`, with its `section` when the tab has several). */
export function ToolGuidance({ view, tab, section }: { view?: string; tab?: 'story' | 'post' | 'share'; section?: string }) {
  const { project, isOwner } = useStudio();
  const { user } = useCurrentUser();
  const progressCtx = useProgressContext();
  const signals = progressCtx?.signals ?? null;
  const { toast } = useToast();
  const guidance = useGuidance(project.id, project.settings?.guidanceOff === true);
  // The structure answer the guide's step list depends on, read from the brief like the Path does (the hub passes the same answer).
  const format = signals?.project_type ?? null;
  const phase = progressCtx?.progress?.phased === false ? null : progressCtx?.progress?.current.id ?? null; // a Notes project has no phases to hint at
  const brief = useProjectBrief(phase ? project.id : null, format, phase);
  const structure = structureAnswer(brief.answers);
  const { loaded, progress, progressLoaded, update, profile, view: guide } = useGuideView(project.id, signals, {
    isOwner, format, structure, userId: user?.id ?? null, role: null,
  });
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!loaded || !user || !progressLoaded || !profile || !guide || guidance.state.off || guidance.state.muted || progress.hidden || later) return null;
  const step = tab ? stepForTab(guide, tab, section) : stepForTool(guide, view ?? '');
  if (!step) return null;

  const done = async () => {
    setBusy(true);
    try { await update({ done: [...progress.done.filter((x) => x !== step.id), step.id] }); }
    catch { toast('Could not save that step', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <aside className={`${g.panel} ${g.slim}`} style={{ marginBottom: 16 }} aria-label={`Guide: ${step.title}`} data-testid="tool-guidance">
      <div style={{ minWidth: 0, flex: '1 1 280px' }}>
        <p className={g.eyebrow}>Guide · {step.title}</p>
        <p className={g.do} style={{ margin: '2px 0 0' }}>{step.text.do}</p>
        {step.text.tip && <p className={g.pace}>{step.text.tip}</p>}
      </div>
      <div className={g.actions}>
        {step.auto
          ? <span className={g.auto}>Ticks itself when the work is in.</span>
          : <Button variant="ghost" size="sm" disabled={busy} onClick={done}>I did this</Button>}
        <Button variant="ghost" size="sm" onClick={() => setLater(true)}>Not now</Button>
        <Button variant="ghost" size="sm" onClick={() => guidance.setMuted(true)}>Mute for this project</Button>
      </div>
    </aside>
  );
}
