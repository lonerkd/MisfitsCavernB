'use client';

// Next Press (Run D D1, owner 2026-12-11; Dec 12 clamp + redesign): where
// the work is inside the phase the owner declared, and the one press that
// moves it. Whole card is the button; Open is only the cue. One stage word,
// one count, quiet receipts — the phase panel below carries the detail.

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
  const behindShown = life.behind.slice(0, 3);
  const behindMore = life.behind.length - behindShown.length;
  const body = (
    <>
      <div className={p.eyebrow}>
        Next press · {life.stageLabel}
        {life.phaseLabel && <span className={p.nextPressPhase}> · {life.phaseLabel}</span>}
      </div>
      <div className={p.nextPressSpine} aria-label={`Lifecycle stage ${life.stageLabel}`}>
        {life.spine.map((band) => (
          <span key={band.id} data-spine={band.id} data-state={band.state} className={p.nextPressStage}>
            {band.earned && band.state !== 'current' ? '✓ ' : ''}{band.label}
            {band.subLabel && <span className={p.nextPressSub}> · {band.subLabel}</span>}
            {band.total > 0 && (band.state === 'current' || band.state === 'open') && (
              <span className={p.nextPressFraction}> {band.done}/{band.total}</span>
            )}
          </span>
        ))}
      </div>
      {life.next ? (
        <>
          <div className={p.nextPressLabel}>
            <span className={p.nextPressTitle}>{life.next.label}</span>
            {life.next.progress && (
              <span className={p.nextPressCount}>{life.next.progress.value} of {life.next.progress.of}</span>
            )}
            <span className={p.nextPressOpen}>Open →</span>
          </div>
          <div className={p.nextPressHint}>{life.next.hint}</div>
          {life.next.detail && <div className={p.nextPressDetail}>{life.next.detail}</div>}
        </>
      ) : (
        <div className={p.nextPressLabel}><span className={p.nextPressTitle}>Every milestone is done — the work is out.</span></div>
      )}
      {life.evidence.length > 0 && (
        <div className={p.nextPressReceipts}>Because: {life.evidence.join(' · ')}</div>
      )}
      {(life.then.length > 0 || behindShown.length > 0) && (
        <div className={p.nextPressQuiet}>
          {life.then.length > 0 && <span>Then: {life.then.map((t) => t.label).join(' · ')}</span>}
          {behindShown.length > 0 && (
            <span>Still open behind you: {behindShown.map((b) => b.label).join(' · ')}{behindMore > 0 ? ` · +${behindMore} more` : ''}</span>
          )}
        </div>
      )}
      <div className={p.nextPressTracks}>
        {life.tracks.map((t) => (
          <span key={t.id} data-track={t.id} data-state={t.state} className={p.nextPressTrack}>
            <span className={p.nextPressTrackName}>{t.label} · {t.state}</span>
            <span className={p.nextPressTrackEvidence}>{t.evidence}</span>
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
