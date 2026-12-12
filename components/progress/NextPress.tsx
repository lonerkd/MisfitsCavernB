'use client';

// Next Press (Run D D1, owner 2026-12-11): where the work actually is on
// the idea → massive-project ladder, and the one press that moves it.
// Whole card is the button; Open is only the cue. Lifecycle derivation is
// pure (lib/os/lifecycle.ts) over the same signals the phase panel reads.

import React from 'react';
import { lifecycleOf } from '@/lib/os/lifecycle';
import type { Place, ProjectProgress, ProjectSignals } from '@/lib/os/progress';
import { localDay } from '@/lib/writing/core';
import { PlaceLink, accentVars } from './Bricks';
import p from './progress.module.css';

export function NextPress({ projectId, signals, progress, accent, onNavigate }: {
  projectId: string;
  signals: ProjectSignals;
  progress: ProjectProgress;
  accent?: string | null;
  onNavigate?: (place: Place) => boolean;
}) {
  const life = lifecycleOf(signals, progress, localDay());
  if (!life) return null;
  const body = (
    <>
      <div className={p.eyebrow}>
        Next press · {life.stageLabel}
        {progress.current.label !== life.stageLabel && <span className={p.nextPressPhase}> · {progress.current.label}</span>}
      </div>
      <div className={p.nextPressLadder} aria-label={`Lifecycle stage ${life.stageLabel}`}>
        {life.stages.map((st) => (
          <span key={st.id} data-stage={st.id} data-state={st.state} className={p.nextPressStage}>
            {st.state === 'done' ? '✓ ' : ''}{st.label}
          </span>
        ))}
      </div>
      {life.next ? (
        <>
          <div className={p.nextPressLabel}>{life.next.label}<span className={p.nextPressOpen}>Open →</span></div>
          <div className={p.nextPressHint}>{life.next.hint}</div>
          {life.next.progress && (
            <div className={p.summary}>{life.next.progress.value} of {life.next.progress.of} done</div>
          )}
          {life.next.detail && <div className={p.summary}>{life.next.detail}</div>}
        </>
      ) : (
        <div className={p.nextPressLabel}>Every milestone is done — the work is out.</div>
      )}
      {life.evidence.length > 0 && (
        <div className={p.summary}>Because: {life.evidence.join(' · ')}</div>
      )}
      {life.then.length > 0 && (
        <div className={p.summary}>Then: {life.then.map((t) => t.label).join(' · ')}</div>
      )}
      {life.stageIndex <= 2 && (
        <div className={p.summary} data-rungs>
          Fleshing out: {life.rungs.map((r) => `${r.done ? '✓ ' : ''}${r.label} · ${r.evidence}`).join(' · ')}
        </div>
      )}
      <div className={p.nextPressTracks}>
        {life.tracks.map((t) => (
          <span key={t.id} data-track={t.id} data-state={t.state}>
            {t.label} · {t.state} — {t.evidence}
          </span>
        ))}
      </div>
    </>
  );
  if (!life.next) {
    return <div className={`${p.panel} ${p.nextPress}`} style={accentVars(accent)}>{body}</div>;
  }
  return (
    <PlaceLink
      place={life.next.place}
      projectId={projectId}
      onNavigate={onNavigate}
      className={`${p.panel} ${p.nextPress}`}
      label={`Next press: ${life.next.label}`}
    >
      <span style={accentVars(accent)} className={p.scope}>{body}</span>
    </PlaceLink>
  );
}
