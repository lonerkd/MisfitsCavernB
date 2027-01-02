'use client';

// The project's guide: a walkthrough of the workflow that fits it (a first
// short, a feature, a music video, a podcast, a place on someone else's
// crew…), as deep as the person asked for and paced to the hours they have.
// Steps tick themselves from the project's data where they can; the rest are
// ticked here. Private to each person (guide_progress, ui_prefs.guide).

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Settings2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { accentVars } from '@/components/progress/Bricks';
import { type ProjectProgress, type ProjectSignals } from '@/lib/os/progress';
import { placeHref } from '@/lib/os/place-href';
import { MilestoneList } from '@/components/progress/PhasePanel';
import {
  WORKFLOWS, describeWeeks,
  type GuideProfile, type GuideStep,
} from '@/lib/guides';
import { GuideSetup } from './GuideSetup';
import { useGuideView } from './useGuideView';
import { useGuidance } from '@/lib/guides/useGuidance';
import { FACT_SOURCES } from '@/lib/os/fact-sources';
import g from './guides.module.css';
import { PlainButton } from '@/components/ui/PlainButton';

/** What a self-ticking step read, in words: "Places on the Locations list: 5 · Places on the list marked confirmed: 3". */
function readsLine(reads: GuideStep['reads']): string {
  const shown = (v: GuideStep['reads'][number]['value']) => (v === true ? 'yes' : v === false ? 'no' : v == null ? 'none' : String(v));
  return reads.map((r) => `${FACT_SOURCES.signals[r.fact]?.means ?? r.fact}: ${shown(r.value)}`).join(' · ');
}

const hrs = (n: number) => (n < 1 ? `${n * 60} min` : `${n}h`);

function StepItem({ step, projectId, open, busy, onTick }: {
  step: GuideStep; projectId: string; open: boolean; busy: boolean; onTick: (done: boolean) => void;
}) {
  const id = `guide-step-${step.id}`;
  const t = step.text;
  const deep = !!(t.why || t.how?.length || t.watch);
  return (
    <li className={`${g.step} ${step.done ? g.done : ''}`}>
      {/* Done is state, so it is the disc (Run B); auto steps show it lit and locked. */}
      <DiscSwitch compact hideState label={step.title} on={step.done} disabled={step.auto || busy}
        onChange={onTick} describedBy={step.auto ? `${id}-auto` : undefined} accent="var(--pa)" />
      <div>
        <span className={g.stepTitle}>
          {step.title}
          {step.learn && <span className={`${g.meta} ${g.learn}`}>Basics</span>}
          {!step.done && <span className={g.meta}>{step.progress ? `${step.progress.value}/${step.progress.of} · ` : ''}~{hrs(step.hours)}</span>}
        </span>
        <p className={g.do}>{t.do}</p>
        {t.tip && <p className={g.tip}>{t.tip}</p>}
        {deep && (
          <details className={g.details} open={open}>
            <summary className={g.summary}>Walk me through it</summary>
            {t.why && <p className={g.why}>{t.why}</p>}
            {t.how && t.how.length > 0 && <ol className={g.how}>{t.how.map((h) => <li key={h}>{h}</li>)}</ol>}
            {t.watch && <p className={g.watch}>Watch for: {t.watch}</p>}
          </details>
        )}
        <div className={g.actions}>
          {!step.done && <Link href={placeHref(step.place, projectId)} className={g.btn}>Go <ArrowRight size={11} aria-hidden /></Link>}
          {step.auto && <span id={`${id}-auto`} className={g.auto}>{step.done ? 'Done: the project shows it.' : 'Ticks itself when the work is in.'}</span>}
        </div>
        {step.auto && step.reads.length > 0 && <p className={g.reads}>Read from: {readsLine(step.reads)}</p>}
      </div>
    </li>
  );
}

export function GuidePanel({ projectId, signals, isOwner, format, structure, accent, userId, role, projectOff = false, onProjectOff, embedded = false, milestones = null }: {
  projectId: string;
  signals: ProjectSignals;
  isOwner: boolean;
  format: string | null;
  structure: string | null;
  accent?: string;
  userId: string | null;
  role: string | null;
  /** The project's own guidance switch (projects.settings.guidanceOff), read by the page. */
  projectOff?: boolean;
  /** The owner flipping the project's switch; absent, the switch is read-only here. */
  onProjectOff?: (off: boolean) => void;
  /** Drawn inside the Path panel (the Brief and the Guide as one panel, BACKLOG 3.57): no frame of its own, and the Next card
      above it carries the current step's heading, so the guide is the map under it. */
  embedded?: boolean;
  /** The project's milestones: the ones no step stands for are listed with the steps, so the Path is the one list. */
  milestones?: ProjectProgress | null;
}) {
  const { toast } = useToast();
  // The guide's computation is shared with the project brain (useGuideView):
  // the panel renders the view; the brain reads the same one for its needs.
  const { loaded, savePrefs, progress, progressLoaded, update, profile, workflow, view } =
    useGuideView(projectId, signals, { isOwner, format, structure, userId, role });
  const [tuning, setTuning] = useState(false);
  const [busy, setBusy] = useState(false);
  // Which "Every step" phase is open; null follows the phase the guide says is current. A press is
  // state, not a <details> attribute React keeps resetting — the controlled-open rows snapped back.
  const [openPhase, setOpenPhase] = useState<number | null>(null);
  const guidance = useGuidance(projectId, projectOff);
  // Standalone, the guide is its own panel (#guide); inside the Path it is a part of that panel, which carries the id and the frame.
  const frame = (slim: boolean, name: { label: string } | { labelledBy: string }) => ({
    ...(embedded ? {} : { id: 'guide' }),
    className: `${g.panel} ${slim ? g.slim : ''} ${embedded ? g.embedded : ''}`,
    style: accentVars(accent),
    ...('label' in name ? { 'aria-label': name.label } : { 'aria-labelledby': name.labelledBy }),
  });

  if (!loaded || !userId || !progressLoaded) return null;

  const saveProfile = async (p: GuideProfile) => {
    try {
      await savePrefs({ guide: p });
      setTuning(false);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save that', 'error');
    }
  };
  const change = async (patch: Parameters<typeof update>[0], failed = 'Could not save the guide') => {
    setBusy(true);
    try { await update(patch); } catch { toast(failed, 'error'); } finally { setBusy(false); }
  };
  const tick = (step: GuideStep, done: boolean) => {
    const rest = progress.done.filter((x) => x !== step.id);
    void change({ done: done ? [...rest, step.id] : rest }, 'Could not tick that step');
  };

  if (guidance.state.off) {
    return (
      <section {...frame(true, { label: 'Guide' })}>
        <p className={g.eyebrow}>{guidance.state.projectOff ? 'Guidance is off on this project' : 'Your guidance is off'}</p>
        <p className={g.pace} style={{ margin: '2px 0 8px' }}>
          {guidance.state.projectOff
            ? 'The guided pass is off for everyone on this production. The brief and every tool stay exactly where they were.'
            : 'You turned guidance off. It stays off everywhere until you turn it back on. The brief and every tool stay exactly where they were.'}
        </p>
        {guidance.state.projectOff
          ? (isOwner && onProjectOff && (
            <Button variant="ghost" size="sm" onClick={() => onProjectOff(false)}><BookOpen size={11} aria-hidden /> Turn guidance on</Button>
          ))
          : (
            <Button variant="ghost" size="sm" onClick={() => guidance.setAccountOff(false)}><BookOpen size={11} aria-hidden /> Turn my guidance on</Button>
          )}
      </section>
    );
  }

  if (progress.hidden) {
    return (
      <section {...frame(true, { label: 'Guide' })}>
        <p className={g.eyebrow}>Guide put away</p>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => change({ hidden: false })}><BookOpen size={11} aria-hidden /> Show the guide</Button>
      </section>
    );
  }

  if (!profile || !view) {
    return (
      <section {...frame(false, { labelledBy: 'guide-title' })}>
        <div className={g.head}>
          <div>
            <p className={g.eyebrow}>A guide for this project</p>
            <h2 id="guide-title" className={g.title}>How do you work?</h2>
            <p className={g.lead}>Four quick answers set how much the guide explains and how it paces the work: step by step for a first film, a checklist for a seasoned crew.</p>
          </div>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => change({ hidden: true })}>Not now</Button>
        </div>
        <GuideSetup initial={null} onSave={saveProfile} saveLabel="Show my guide" idPrefix="guide-first" />
      </section>
    );
  }

  const { next, thisWeek } = view;
  const openIndex = openPhase ?? view.currentIndex;
  const firstWeek = new Set(thisWeek.map((s) => s.id));
  // A step that stands for a milestone is its tick, so the milestone is listed once, as that step; the others join their phase.
  const stood = new Set(view.phases.flatMap((p) => p.steps.map((s) => s.milestone).filter((x): x is string => !!x)));
  const extraOf = (phaseId: string): { index: number; ids: Set<string>; done: number } | null => {
    const ph = milestones?.phases.find((x) => x.id === phaseId);
    if (!ph) return null;
    const own = ph.milestones.filter((m) => !stood.has(m.id) && !m.notFor);
    return own.length ? { index: ph.index, ids: new Set(own.map((m) => m.id)), done: own.filter((m) => m.done).length } : null;
  };
  const pace = view.hoursLeft > 0
    ? `${view.totals.done} of ${view.totals.total} steps · about ${Math.ceil(view.hoursLeft)} hours left, ${describeWeeks(view.weeksLeft)} at ${profile.hours}h a week`
    : `All ${view.totals.total} steps done`;
  const options = WORKFLOWS.filter((w) => !!w.crew === !isOwner || w.id === workflow.id);

  return (
    <section {...frame(false, embedded ? { label: 'The whole path' } : { labelledBy: 'guide-title' })}>
      <div className={g.head}>
        <div>
          <p className={g.eyebrow}>Your guide · {workflow.label}</p>
          {!embedded && <h2 id="guide-title" className={g.title}>{next ? next.title : 'Every step done'}</h2>}
          <p className={g.pace}>{pace}</p>
        </div>
        <div className={g.controls}>
          <label htmlFor="guide-workflow" className="sr-only">Guide</label>
          <Select id="guide-workflow" size="sm" value={workflow.id} disabled={busy}
            onChange={(e) => change({ workflow: e.target.value })}>
            {options.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </Select>
          <Button variant="ghost" size="sm" aria-expanded={tuning} onClick={() => setTuning((v) => !v)}><Settings2 size={11} aria-hidden /> Tune</Button>
          <Button variant="ghost" size="sm" aria-pressed={guidance.state.muted} onClick={() => guidance.setMuted(!guidance.state.muted)}>
            {guidance.state.muted ? 'Unmute pushes' : 'Mute pushes'}
          </Button>
          {isOwner && onProjectOff && (
            <Button variant="ghost" size="sm" onClick={() => onProjectOff(true)}>Guidance off for this project</Button>
          )}
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => change({ hidden: true })}>Put away</Button>
        </div>
      </div>
      <p className={g.lead}>{workflow.blurb}</p>

      {tuning && <GuideSetup key={JSON.stringify(profile)} initial={profile} onSave={saveProfile} onCancel={() => setTuning(false)} idPrefix="guide-tune" />}

      {thisWeek.length > 0 && (
        <>
          <h3 className={g.sectionTitle}>This week · {profile.hours}h</h3>
          <ul className={g.steps} aria-label="This week">
            {thisWeek.map((s, i) => (
              <StepItem key={s.id} step={s} projectId={projectId} open={i === 0} busy={busy} onTick={(d) => tick(s, d)} />
            ))}
          </ul>
        </>
      )}

      <h3 className={g.sectionTitle}>Every step</h3>
      <div className={g.phases}>
        {view.phases.filter((p) => p.total > 0 || extraOf(p.id)).map((p) => {
          const extra = extraOf(p.id);
          const steps = p.steps.filter((s) => !firstWeek.has(s.id));
          const open = p.index === openIndex;
          return (
            <div key={p.id} className={g.phase}>
              <PlainButton type="button" className={g.phaseSummary} aria-expanded={open} onClick={() => setOpenPhase(open ? -1 : p.index)}>
                <span className={g.phaseLabel}>{p.label}{p.index === view.currentIndex && <span className={g.now}>· now</span>}</span>
                <span className={g.phaseCount}>{p.done + (extra?.done ?? 0)}/{p.total + (extra?.ids.size ?? 0)}</span>
              </PlainButton>
              {open && (steps.length > 0 ? (
                <ul className={g.steps} aria-label={`${p.label} steps`}>
                  {steps.map((s) => (
                    <StepItem key={s.id} step={s} projectId={projectId} open={false} busy={busy} onTick={(d) => tick(s, d)} />
                  ))}
                </ul>
              ) : !extra && (
                <p className={g.phaseNote}>Everything for this phase is in This week, above.</p>
              ))}
              {open && extra && milestones && (
                <MilestoneList progress={milestones} phaseIndex={extra.index} projectId={projectId} only={extra.ids} />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
