'use client';

// Next Press (Run D D1; Dec 12 clamp; §6.4 one Next slot): the one
// headline for what moves this project — dated deadline, then guide
// step, then the lifecycle press (lib/os/next-arbitration.ts). Brain
// needs and losing candidates render as "also open", never as a second
// "next". The timeline lives in PhasePanel now (one timeline, not two
// spine rows); this card carries stage, press, receipts and tracks.
// Whole card is the button; Open is only the cue.

import type { ProjectNeed } from '@/lib/brain/needs';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { PillZone } from '@/components/island/PillZone';
import { WhyThis } from '@/components/brain/WhyThis';
import React from 'react';
import { lifecycleOf } from '@/lib/os/lifecycle';
import { arbitrateNext, deadlineCandidate, type NextCandidate } from '@/lib/os/next-arbitration';
import type { Place, ProjectProgress, ProjectSignals } from '@/lib/os/progress';
import { localDay } from '@/lib/writing/core';
import { PlaceLink, accentVars } from './Bricks';
import p from './progress.module.css';

const SOURCE_WORD = { deadline: 'deadline', guide: 'guide step', lifecycle: 'next press' } as const;

export function NextPress({ projectId, signals, progress, accent, onNavigate, guide, brain }: {
  projectId: string;
  signals: ProjectSignals;
  progress: ProjectProgress;
  accent?: string | null;
  onNavigate?: (place: Place) => boolean;
  /** The guide's current step, when a guide is set up (arbitration input). */
  guide?: { label: string; hint: string; place: Place; detail?: string } | null;
  /** The brain's top need: also-open only, never the headline. */
  brain?: { label: string; place: Place; need?: ProjectNeed; isOwner?: boolean } | null;
}) {
  const today = localDay();
  const life = lifecycleOf(signals, progress, today);
  if (!life) return null;
  const lifecycle: NextCandidate | null = life.next ? {
    source: 'lifecycle', label: life.next.label, hint: life.next.hint,
    place: life.next.place, detail: life.next.detail,
  } : null;
  const { winner, alsoOpen } = arbitrateNext({
    deadline: deadlineCandidate(signals, today),
    guide: guide ? { source: 'guide', ...guide } : null,
    lifecycle,
    // A need that carries its reason is listed under the card (a link cannot hold the Why this? button).
    brain: brain?.need ? null : brain ?? null,
  });
  const behindShown = life.behind.slice(0, 3);
  const body = (
    <>
      <div className={p.eyebrow}>
        Next press · {life.stageLabel}
        {life.phaseLabel && <span className={p.nextPressPhase}> · {life.phaseLabel}</span>}
        {winner && winner.source !== 'lifecycle' && (
          <span className={p.nextPressPhase}> · {SOURCE_WORD[winner.source]}</span>
        )}
      </div>
      {winner ? (
        <>
          <div className={p.nextPressLabel}>
            <span className={p.nextPressTitle}>{winner.label}</span>
            {winner.source === 'lifecycle' && life.next?.progress && (
              <span className={p.nextPressCount}>{life.next.progress.value} of {life.next.progress.of}</span>
            )}
            <span className={p.nextPressOpen}>Open →</span>
          </div>
          <div className={p.nextPressHint}>{winner.hint}</div>
          {winner.detail && <div className={p.nextPressDetail}>{winner.detail}</div>}
        </>
      ) : (
        <div className={p.nextPressLabel}><span className={p.nextPressTitle}>Every milestone is done — the work is out.</span></div>
      )}
      {alsoOpen.length > 0 && (
        <div className={p.nextPressQuiet} data-also-open>
          <span>Also open: {alsoOpen.map((a) => a.label).join(' · ')}</span>
        </div>
      )}
      {life.evidence.length > 0 && (
        <div className={p.nextPressReceipts}>Because: {life.evidence.join(' · ')}</div>
      )}
      {winner?.source === 'lifecycle' && (life.then.length > 0 || behindShown.length > 0) && (
        <div className={p.nextPressQuiet}>
          {life.then.length > 0 && <span>Then: {life.then.map((t) => t.label).join(' · ')}</span>}
          {behindShown.length > 0 && (
            // Up to three earlier steps are named; more than that folds into one line (a count and the first), so a long
            // backlog does not crowd the lead (3.75 item 4, 3.83).
            <span>{life.behind.length > 3
              ? `Still open behind you: ${life.behind.length} steps from earlier phases, first ${life.behind[0].label}`
              : `Still open behind you: ${behindShown.map((b) => b.label).join(' · ')}`}</span>
          )}
        </div>
      )}
      <div className={p.nextPressTracks}>
        {life.tracks.map((t) => (
          <span key={t.id} data-track={t.id} data-state={t.state} className={p.nextPressTrack}>
            <span className={p.nextPressTrackName}>{t.label} · {t.state === 'not-started' ? 'not started' : t.state}</span>
            <span className={p.nextPressTrackEvidence}>{t.evidence}</span>
          </span>
        ))}
      </div>
    </>
  );
  const needRow = brain?.need && (!winner || brain.label.trim().toLowerCase() !== winner.label.trim().toLowerCase())
    ? <NeedLine label={brain.label} need={brain.need} isOwner={!!brain.isOwner} />
    : null;
  if (!winner) {
    return <><div className={`${p.panel} ${p.nextPress}`} style={accentVars(accent)}>{body}</div>{needRow}</>;
  }
  return (
    <>
    <PlaceLink
      place={winner.place}
      projectId={projectId}
      onNavigate={onNavigate}
      className={`${p.panel} ${p.nextPress}`}
      // No aria-label: the card's name is the words it shows ("Next press · Writing", the press, its hint), so speech and
      // voice control match the screen (WCAG 2.5.3; axe flagged the old "Next press: …" label).
    >
      <span style={accentVars(accent)} className={p.scope}>{body}</span>
    </PlaceLink>
    {needRow}
    </>
  );
}

/** The brain's need under the card, with its reason. A zone: hold the layer key over it and 9 opens the reason. */
function NeedLine({ label, need, isOwner }: { label: string; need: ProjectNeed; isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <PillZone descriptor={{ module: 'studio', title: 'Also open', actions: [{ id: 'why', slot: 'more', label: open ? 'Hide why' : 'Why this?', onClick: () => setOpen((v) => !v) }] }}>
      <div className={p.nextPressQuiet} data-also-open style={{ margin: '8px 0 0', alignItems: 'center' }}>
        <span>Also open: {label}</span>
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>Why this?</Button>
        {open && <WhyThis need={need} isOwner={isOwner} />}
      </div>
    </PillZone>
  );
}
