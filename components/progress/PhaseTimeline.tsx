'use client';

// The one timeline (LIFECYCLE-RUN-D §6.4): the sidebar spine —
// Write / Prep / Shoot / Post / Release — with sub-states and earned-only
// fractions, replacing PhasePanel's ring + abbreviation rail and Next
// Press's duplicate spine row. Each word is a button selecting that
// phase's milestones below; a band ticks only when its milestones are
// all done, a past-but-open band shows its fraction, never a tick.

import React from 'react';
import { Check } from 'lucide-react';
import type { FormatStageState, LifecycleSpine } from '@/lib/os/lifecycle';
import type { Phase } from '@/lib/os/phases';
import type { ProjectProgress } from '@/lib/os/progress';
import p from './progress.module.css';
import { Button } from '@/components/ui/Button';

const BAND_PHASE: Record<LifecycleSpine['id'], Phase> = {
  write: 'development',
  prep: 'pre-production',
  shoot: 'production',
  post: 'post-production',
  release: 'delivery',
};

const CANONICAL: Record<string, string> = { development: 'Development', 'pre-production': 'Pre-Production', production: 'Production', 'post-production': 'Post-Production', delivery: 'Delivery' };

export function PhaseTimeline({ spine, progress, selectedIndex, onSelect, stages = [] }: {
  /** The stages the format adds inside its phases (an anime's storyboard to compositing), with where each stands. */
  stages?: FormatStageState[];
  spine: LifecycleSpine[];
  progress: ProjectProgress;
  selectedIndex: number;
  onSelect: (phaseIndex: number) => void;
}) {
  return (
    <>
    <ol className={p.timeline} aria-label="Project timeline">
      {spine.map((band, i) => {
        const phaseIndex = progress.phases.findIndex((ph) => ph.id === BAND_PHASE[band.id]);
        const phase = phaseIndex >= 0 ? progress.phases[phaseIndex] : null;
        const current = band.state === 'current';
        // A format that renames the phase (an anime's "Animation", a podcast's "Recording") is read in its own word, not the spine's.
        const word = phase && phase.label !== CANONICAL[phase.id] ? phase.label : band.label;
        // The name holds every word the pill shows, the count as it is drawn (WCAG 2.5.3: a person who says what they see can press it).
        const label = `${word}${band.subLabel ? `, ${band.subLabel}` : ''}: ${band.total > 0 ? `${band.done}/${band.total} milestones` : 'no milestones'}${current ? ', current' : ''}${band.earned && !current ? ', earned' : ''}`;
        return (
          <li key={band.id} className={p.timelineItem}>
            <Button
              variant="ghost" size="sm"
              data-spine={band.id}
              data-state={band.state}
              style={{ fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)', textTransform: 'uppercase', borderRadius: 9999 }}
              className={[p.timelineBtn, current && p.railCurrent, phaseIndex === selectedIndex && p.railSelected].filter(Boolean).join(' ')}
              aria-pressed={phaseIndex >= 0 && phaseIndex === selectedIndex}
              aria-current={current ? 'step' : undefined}
              aria-label={label}
              disabled={phaseIndex < 0}
              title={phase ? `${phase.label} milestones` : `${band.label} is skipped for this format`}
              onClick={() => { if (phaseIndex >= 0) onSelect(phaseIndex); }}
            >
              {band.earned && !current && <Check size={12} aria-hidden />}
              {word}
              {/* The spaces keep the words apart for anyone reading the text (and the label check): the spans sit flush otherwise. */}
              {band.subLabel && <>{' '}<span className={p.nextPressSub}>· {band.subLabel}</span></>}
              {band.total > 0 && <>{' '}<span className={p.railCount} aria-hidden>{band.done}/{band.total}</span></>}
            </Button>
            {i < spine.length - 1 && <span aria-hidden className={`${p.railLine} ${band.earned ? p.railLineDone : ''}`} />}
          </li>
        );
      })}
    </ol>
    {stages.length > 0 && (
      <ol aria-label="Stages" data-testid="format-stages" style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0 0', padding: 0, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' }}>
        {stages.map((st) => (
          <li key={st.id} data-state={st.state} aria-current={st.state === 'current' ? 'step' : undefined}
            style={{ padding: '4px 8px', borderRadius: 9999, border: '1px solid var(--border)', color: st.state === 'ahead' ? 'var(--fg-dim)' : 'var(--fg-strong)', background: st.state === 'current' ? 'var(--bg-3)' : 'transparent', opacity: st.state === 'done' ? 0.7 : 1 }}>
            {st.state === 'done' ? '✓ ' : ''}{st.label} <span aria-hidden>{st.done}/{st.total}</span>
          </li>
        ))}
      </ol>
    )}
    </>
  );
}
