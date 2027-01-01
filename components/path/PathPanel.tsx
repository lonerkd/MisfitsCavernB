'use client';

// The Path: the Brief and the Guide as one panel (One Path, BACKLOG 3.57). It leads with the one thing to do now — the shoot
// day's own next step when a call sheet is dated today, then the guide's current step (the Next card) — and keeps the rest a tap
// away: the whole path (every step, phase by phase, This week, the guide's tuning) and the brief, drawn as the path's setup
// ("Shaping this project · 13 of 20 answered") instead of a second progress panel. Every part reads the same guide store and the
// same brief, so the card, the map and the project brain can never disagree.
//
// `#guide` opens the map and `#brief` the brief, so the links that land on either (a milestone's place, the editor's brief link,
// the brain's fix places) still arrive at what they name.

import React, { useEffect, useState } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { accentVars } from '@/components/progress/Bricks';
import { Button } from '@/components/ui/Button';
import { GuidePanel } from '@/components/guides/GuidePanel';
import { NextCard } from '@/components/guides/NextCard';
import { useGuideView } from '@/components/guides/useGuideView';
import { useGuidance } from '@/lib/guides/useGuidance';
import { briefProgress, type ProjectBrief } from '@/lib/brief';
import type { ProjectProgress, ProjectSignals } from '@/lib/os/progress';
import type { Phase } from '@/lib/os/phases';
import { TodayOnSet } from './TodayOnSet';
import g from '@/components/guides/guides.module.css';
import p from './path.module.css';

// The brief opens on a tap (or its own address), so its questions load then, not with the page.
const BriefPanel = lazyPanel(() => import('@/components/brief/BriefPanel').then((m) => m.BriefPanel));

/** Which part an address's hash asks for: the map (#guide) or the brief (#brief). */
export function pathPartFor(hash: string): 'map' | 'brief' | 'place' | null {
  const id = hash.replace(/^#/, '');
  return id === 'guide' ? 'map' : id === 'brief' ? 'brief' : id === 'map' ? 'place' : null;
}

export function PathPanel({
  projectId, signals, isOwner, format, structure, accent, userId, role, projectOff = false, onProjectOff,
  brief, projectTitle, phase, canEdit, guidanceOff, hideNextHeadline = false, placeMap = null, milestones = null,
}: {
  projectId: string;
  signals: ProjectSignals;
  isOwner: boolean;
  format: string | null;
  structure: string | null;
  accent?: string;
  userId: string | null;
  role: string | null;
  projectOff?: boolean;
  onProjectOff?: (off: boolean) => void;
  brief: ProjectBrief;
  projectTitle: string;
  phase: Phase | null;
  canEdit: boolean;
  guidanceOff: boolean;
  /** The hub's one Next slot already headlines the deadline/guide step (§6.4): the Path keeps detail, not a second headline. */
  hideNextHeadline?: boolean;
  /** The stage-by-stage map of the project, folded under the Path so the page has one guidance panel, not two (#map opens it). */
  placeMap?: React.ReactNode;
  /** The project's milestones, listed with the guide's steps so the Path is the one list. */
  milestones?: ProjectProgress | null;
}) {
  const { loaded, progress, progressLoaded, profile, view } = useGuideView(projectId, signals, { isOwner, format, structure, userId, role });
  const guidance = useGuidance(projectId, projectOff);
  // The Next card stands in for the guide when there is a step to show; otherwise (guidance off, the guide put away, or not set
  // up yet) the guide's own part is what this panel offers, so it is shown, not folded away.
  const ready = loaded && progressLoaded && !!userId && !guidance.state.off && !progress.hidden && !!profile && !!view;
  const [map, setMap] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  // Someone who just set the guide up (or showed it again, or turned guidance back on) is looking at it: keep it open as it turns
  // into the map, rather than folding it away under their hand. A first load that is ready at once opens on the Next card.
  const settled = loaded && progressLoaded && !!userId;
  const [seen, setSeen] = useState<boolean | null>(null);
  if (settled && seen !== ready) {
    if (seen === false && ready) setMap(true);
    setSeen(ready);
  }

  useEffect(() => {
    const open = () => {
      const part = pathPartFor(window.location.hash);
      if (part === 'map') setMap(true);
      if (part === 'brief') setBriefOpen(true);
      if (part === 'place') setPlaceOpen(true);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const shaping = briefProgress(brief.questions, brief.answers, format);
  const moves = guidanceOff ? 0 : brief.moves.filter((m) => m.kind !== 'ask' || canEdit).length;
  // A guide not yet set up is four questions tall; it waits behind one button until asked for (or until an address names it),
  // rather than opening a form on every project. A guide put away or turned off keeps its small row, shown as before.
  const needsSetup = settled && !guidance.state.off && !progress.hidden && !profile;
  const showMap = map || (!ready && !needsSetup);

  return (
    <section id="guide" className={`${g.panel} ${p.path}`} style={accentVars(accent)} aria-label="The Path" data-testid="path">
      {userId && <TodayOnSet projectId={projectId} userId={userId} />}
      {ready && !hideNextHeadline && (
        <NextCard bare projectId={projectId} signals={signals} isOwner={isOwner} format={format} structure={structure}
          accent={accent} userId={userId} role={role} projectOff={projectOff} />
      )}

      <div className={p.bar}>
        {needsSetup && (
          <Button variant="ghost" size="sm" aria-expanded={map} onClick={() => setMap((v) => !v)}>
            {map ? 'Hide the guide setup' : 'Set up the guide · four questions'}
          </Button>
        )}
        {ready && (
          <Button variant="ghost" size="sm" aria-expanded={map} onClick={() => setMap((v) => !v)}>
            {map ? 'Hide the whole path' : 'The whole path'}
          </Button>
        )}
        {placeMap && (
          <Button variant="ghost" size="sm" aria-expanded={placeOpen} onClick={() => setPlaceOpen((v) => !v)}>
            {placeOpen ? 'Hide the map' : 'The map'}
          </Button>
        )}
        {phase && (
          <Button variant="ghost" size="sm" aria-expanded={briefOpen} onClick={() => setBriefOpen((v) => !v)}>
            {`Shaping this project · ${shaping.answered} of ${shaping.of} answered${moves ? ` · ${moves} to look at` : ''}`}
          </Button>
        )}
      </div>

      {showMap && (
        <GuidePanel embedded projectId={projectId} signals={signals} isOwner={isOwner} format={format} structure={structure}
          accent={accent} userId={userId} role={role} projectOff={projectOff} onProjectOff={onProjectOff} milestones={milestones} />
      )}
      {placeOpen && placeMap}
      {briefOpen && phase && (
        <BriefPanel embedded brief={brief} projectId={projectId} projectTitle={projectTitle} format={format} phase={phase}
          canEdit={canEdit} accent={accent} guidanceOff={guidanceOff} lens={isOwner ? null : role} />
      )}
    </section>
  );
}
