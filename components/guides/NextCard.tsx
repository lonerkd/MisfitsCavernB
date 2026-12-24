'use client';

// The one current step of the Path, with one action (One Path slice 3, BACKLOG 3.57). It reads the same guide view as the
// Guide panel below it, so the two never disagree. A step the project's data proves ticks itself; any other is done with
// "I did this", saved like a tick in the panel. Nothing renders while the guide is off, put away or not set up yet.

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { accentVars } from '@/components/progress/Bricks';
import { placeHref, type ProjectSignals } from '@/lib/os/progress';
import { describeWeeks } from '@/lib/guides';
import { useGuidance } from '@/lib/guides/useGuidance';
import { useGuideView } from './useGuideView';
import g from './guides.module.css';

export function NextCard({ projectId, signals, isOwner, format, structure, accent, userId, role, projectOff = false, bare = false, compact = false }: {
  projectId: string; signals: ProjectSignals; isOwner: boolean; format: string | null; structure: string | null;
  accent?: string; userId: string | null; role: string | null; projectOff?: boolean;
  /** Drawn inside the Path panel, which gives it its frame: no frame of its own, and a heading for the panel. */
  bare?: boolean;
  /** For a narrow rail (the editor's): a smaller step title. */
  compact?: boolean;
}) {
  const { toast } = useToast();
  const { loaded, progress, progressLoaded, update, profile, view } = useGuideView(projectId, signals, { isOwner, format, structure, userId, role });
  const guidance = useGuidance(projectId, projectOff);
  const [busy, setBusy] = useState(false);
  if (!loaded || !userId || !progressLoaded || guidance.state.off || progress.hidden || !profile || !view) return null;

  const { next } = view;
  const done = async () => {
    if (!next) return;
    setBusy(true);
    try { await update({ done: [...progress.done.filter((x) => x !== next.id), next.id] }); }
    catch { toast('Could not save that step', 'error'); }
    finally { setBusy(false); }
  };

  const body = (
    <>
      <p className={g.eyebrow}>Next · {view.totals.done} of {view.totals.total} steps</p>
      {next ? (
        <>
          <h2 id={bare ? 'path-title' : undefined} className={g.title} style={{ margin: '2px 0', ...(compact && { fontSize: 16 }) }}>{next.title}</h2>
          <p className={g.do}>{next.text.do}</p>
          <div className={g.actions}>
            <Link href={placeHref(next.place, projectId)} className={g.btn}>Go <ArrowRight size={11} aria-hidden /></Link>
            {next.auto
              ? <span className={g.auto}>Ticks itself when the work is in.</span>
              : <button type="button" className={g.ghost} disabled={busy} onClick={done}><Check size={11} aria-hidden /> I did this</button>}
          </div>
        </>
      ) : (
        <h2 id={bare ? 'path-title' : undefined} className={g.pace} style={{ margin: '2px 0 0' }}>Every step is done — {describeWeeks(0)}.</h2>
      )}
    </>
  );
  if (bare) return <div data-testid="next-card">{body}</div>;
  return (
    <section className={`${g.panel} ${g.slim}`} style={accentVars(accent)} aria-label="Next step" data-testid="next-card">
      {body}
    </section>
  );
}
