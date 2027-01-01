'use client';

import React, { useEffect, useEffectEvent, useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { localDay } from '@/lib/writing/core';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';
import { suggestPhase, toolsOpenedAt, type Place, type ProjectProgress, type ToolState } from '@/lib/os/progress';
import type { ProjectProgressState } from '@/lib/hooks/useProjectProgress';
import { listVersions, approvalBlocker, gatedThingIds } from '@/lib/review/versions';
import { listEntities } from '@/lib/film/links';
import { findFormat, useFormats } from '@/lib/formats/formats';
import { gatesFor } from '@/lib/os/packs';
import { advancePhase, listWorkingMedia, setProjectFormat, setProjectPhase, setUnlockAllTools } from '@/lib/supabase/progress';
import { gateItems, toBulk, type GateDecision, type GateItem } from '@/lib/studio/gate';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Button } from '@/components/ui/Button';

// The gate dialog and the library reader load only when the owner moves a project forward.
const PhaseGate = lazyPanel(() => import('./PhaseGate').then((m) => m.PhaseGate));
import { FormatPicker } from '@/components/formats/FormatPicker';
import { Brick, PlaceLink, accentVars } from './Bricks';
import { usePackShape } from '@/components/studio/StudioSections';
import { placeShown } from '@/lib/os/studio-sections';
import { Lamp } from '@/components/ui/DiscSwitch';
import { MILESTONE_ROLES } from '@/lib/os/phase-needs';
import { finishSteps, pathBadges } from '@/lib/os/finish';
import { lifecycleOf } from '@/lib/os/lifecycle';
import { PhaseTimeline } from './PhaseTimeline';
import { UnlockReveal } from './UnlockReveal';
import p from './progress.module.css';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { rememberSeenPhase } from '@/lib/os/account-prefs';

const SEEN_KEY = (projectId: string) => `mc_seen_phase:${projectId}`;

/**
 * Where the project is, what's done, what's next, and the tools it has
 * unlocked — the project built up phase by phase. Everything is read from
 * the project's data; only the owner moves it between phases.
 */
export function PhasePanel({ projectId, state, isOwner, accent, onNavigate, onFormatChanged, headingLevel = 2, milestonesInPath = false }: {
  projectId: string;
  state: ProjectProgressState;
  isOwner: boolean;
  accent?: string | null;
  /** Handle a place in-page (return true), e.g. the Studio switching tabs. */
  onNavigate?: (place: Place) => boolean;
  /** The Path below lists every milestone next to the guide's steps (the guide is set up): this panel keeps its actions and the one milestone
      that is next, with a line that points to the rest, instead of a second list. */
  milestonesInPath?: boolean;
  /** After the owner changes the project's format. */
  onFormatChanged?: (format: string) => void;
  headingLevel?: 2 | 3;
}) {
  const confirm = useConfirm();
  const { toast } = useToast();
  const { formats } = useFormats();
  const shape = usePackShape(); // a pack shows only the tools it uses: film's tiles are not offered, locked, on a song or a book
  const { progress, signals, loading, error, reload } = state;
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState<{ label: string; tools: ToolState[] } | null>(null);
  const [formatDraft, setFormatDraft] = useState<string | null>(null);
  const [gate, setGate] = useState<{ index: number; items: GateItem[] } | null>(null);
  const style = accentVars(accent);
  const { prefs: uiPrefs, loaded: prefsLoaded, failed: prefsFailed, save: saveUiPrefs } = useUiPrefs();

  // Celebrate phases reached since this person last saw the project, on any device: the account keeps the phase last
  // seen, this device a copy for when the account cannot answer (the first visit only records where it is).
  const currentIndex = progress?.currentIndex;
  useOnChange(`${projectId}:${currentIndex}`, () => setSelected(null));
  const latestProgress = useEffectEvent(() => progress);
  const accountSeen = useEffectEvent(() => uiPrefs.seen_phases?.find((e) => e.project === projectId)?.phase ?? null);
  const prefsSettled = prefsLoaded || prefsFailed;
  useEffect(() => {
    const progress = latestProgress();
    if (!progress || currentIndex == null || !prefsSettled) return;
    let seen: number | null = accountSeen();
    if (seen == null) try { const v = localStorage.getItem(SEEN_KEY(projectId)); seen = v == null ? null : Number(v); } catch {}
    try { localStorage.setItem(SEEN_KEY(projectId), String(currentIndex)); } catch {}
    void rememberSeenPhase(projectId, currentIndex);
    if (seen != null && Number.isFinite(seen) && seen < currentIndex) {
      const tools = progress.phases.slice(seen + 1, currentIndex + 1).flatMap((ph) => toolsOpenedAt(progress, ph.index));
      // Reading and recording what this device last saw is a write, so it
      // happens once per phase change, after commit — not while rendering.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- follows device storage
      setReveal({ label: progress.current.label, tools });
    }
  }, [projectId, currentIndex, prefsSettled]);

  if (loading && !progress) return <Skeleton label="Loading project progress" height={180} radius="lg" />;
  if (!progress || !signals) {
    return error ? <div className={p.panel} style={style}><p className={p.error} role="alert">{error}</p></div> : null;
  }

  const suggested = suggestPhase(signals, progress, localDay());
  // Not offered until the dismissed list has been read: "Not yet" saves the whole list.
  const suggestion = prefsLoaded && !prefsFailed && suggested && !uiPrefs.dismissed.includes(`${projectId}:${progress.phases[suggested.index].id}`) ? suggested : null;
  const notYet = async (index: number) => {
    const key = `${projectId}:${progress.phases[index].id}`;
    try { await saveUiPrefs({ dismissed: [...uiPrefs.dismissed.filter((d) => d !== key), key].slice(-200) }); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save that', 'error'); }
  };
  const shown = progress.phases[selected ?? progress.currentIndex];
  const isCurrent = shown.index === progress.currentIndex;
  const H = `h${headingLevel}` as 'h2' | 'h3';
  const Sub = `h${headingLevel + 1}` as 'h3' | 'h4';

  const moveTo = async (index: number) => {
    const target = progress.phases[index];
    const forward = index > progress.currentIndex;
    // A phase the client has to sign off cannot be left until they have (the database enforces it too).
    if (forward && signals) {
      // The main format's gates and its companion formats' (the database enforces the same union).
      const gates = gatesFor(findFormat(formats, signals.project_type)?.rules.approval_gates, (signals.packs ?? []).map((n) => findFormat(formats, n)?.rules.approval_gates));
      const leaving = progress.phases.slice(progress.currentIndex, index).map((ph) => ph.id);
      if (leaving.some((id) => gates.includes(id))) {
        setBusy(true);
        let blocker: string | null = null;
        try {
          // A pack that declares its kinds gates on the latest sent version of those things too (the database's rule).
          const declared = [signals.project_type, ...(signals.packs ?? [])].flatMap((n) => findFormat(formats, n)?.kinds.map((k) => k.kind) ?? []);
          const things = declared.length ? gatedThingIds(await listEntities(projectId), declared) : undefined;
          blocker = approvalBlocker(await listVersions(projectId), things);
        }
        catch (e) { setBusy(false); toast(e instanceof Error ? e.message : 'Could not check the client’s approval', 'error'); return; }
        setBusy(false);
        if (blocker) { toast(`Not yet: ${blocker}`, 'error'); return; }
      }
    }
    if (forward) {
      const left = progress.phases.slice(0, index).reduce((n, ph) => n + (ph.total - ph.done), 0);
      if (left > 0 && !await confirm({
        title: `Move to ${target.label}?`,
        message: `${left} milestone${left === 1 ? '' : 's'} before ${target.label} ${left === 1 ? 'isn’t' : 'aren’t'} done yet. You can come back to ${left === 1 ? 'it' : 'them'} — nothing is lost.`,
        confirmLabel: `Move to ${target.label}`,
        danger: false,
      })) return;
    } else if (!await confirm({
      title: `Back to ${target.label}?`,
      message: 'Tools already opened stay open for work in progress; the project page and Studio show this phase.',
      confirmLabel: `Back to ${target.label}`,
      danger: false,
    })) return;
    // Leaving a phase for the next one: the owner decides what the library carries on.
    if (forward && isOwner) {
      setBusy(true);
      let items: GateItem[] = [];
      try { items = gateItems(await listWorkingMedia(projectId)); }
      catch (e) { setBusy(false); toast(e instanceof Error ? e.message : 'Could not read the library', 'error'); return; }
      setBusy(false);
      if (items.length) { setGate({ index, items }); return; }
    }
    setBusy(true);
    try {
      await setProjectPhase(projectId, target.id);
      await reload();
      toast(`${target.label} — ${forward ? 'unlocked' : 'set as the current phase'}.`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change the phase', 'error');
    } finally {
      setBusy(false);
    }
  };

  const passGate = async (decisions: GateDecision[]) => {
    if (!gate) return;
    const target = progress.phases[gate.index];
    const bulk = toBulk(decisions);
    if (bulk.tooMany) { toast('That is too many separate choices to apply at once — use Carry all or Archive all first, then adjust.', 'error'); return; }
    setBusy(true);
    try {
      const done = await advancePhase(projectId, target.id, bulk);
      setGate(null);
      await reload();
      toast(`${target.label} — unlocked.${done.archived ? ` ${done.archived} item${done.archived === 1 ? '' : 's'} archived.` : ''}`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not pass the gate', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveFormat = async () => {
    if (!formatDraft || formatDraft === signals.project_type) { setFormatDraft(null); return; }
    setBusy(true);
    try {
      await setProjectFormat(projectId, formatDraft);
      await reload();
      onFormatChanged?.(formatDraft);
      toast(`Now a ${formatDraft}. Phases and milestones follow the new format.`, 'success');
      setFormatDraft(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change the format', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleUnlockAll = async () => {
    const next = !signals.unlock_all;
    try {
      await setUnlockAllTools(projectId, next);
      toast(next ? 'Every tool is open for this project.' : 'Tools now open phase by phase.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change this setting', 'error');
    }
  };

  // A format with no phases (Notes): no ring, no milestones; just what it is, and the owner's way to a format that has them.
  if (!progress.phased) {
    return (
      <section className={p.panel} style={style} aria-labelledby={`phase-title-${projectId}`}>
        <div className={p.head}>
          <div className={p.headText}>
            <div className={p.eyebrow}>
              {signals.project_type}
              {isOwner && formatDraft == null && (
                <button type="button" className={p.inlineBtn} onClick={() => setFormatDraft('Feature')}>Change format</button>
              )}
            </div>
            <H id={`phase-title-${projectId}`} className={p.phaseName}>No phases here</H>
            <div className={p.summary}>Everything is open. Add notes, files, boards, people and music, and turn it into a film or a series later if you want to.</div>
          </div>
        </div>
        {isOwner && formatDraft != null && (
          <div className={p.formatBox}>
            <FormatPicker value={formatDraft} onChange={setFormatDraft} label="Project format" disabled={busy} />
            <p className={p.note}>Work already done stays; nothing is deleted.</p>
            <div className={p.advance}>
              <Button variant="primary" size="sm" disabled={busy || formatDraft === signals.project_type} onClick={saveFormat}>Make it a {formatDraft}</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setFormatDraft(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className={p.panel} style={style} aria-labelledby={`phase-title-${projectId}`}>
      <div className={p.head}>
        <div className={p.headText}>
          <div className={p.eyebrow}>
            {signals.project_type}
            {isOwner && formatDraft == null && (
              <button type="button" className={p.inlineBtn} onClick={() => setFormatDraft(signals.project_type ?? 'Feature')}>
                Change format
              </button>
            )}
          </div>
          <H id={`phase-title-${projectId}`} className={p.phaseName}>{progress.current.label}</H>
          <div className={p.summary}>
            {progress.ready && progress.next ? <span className={p.ready}>Everything here is done — ready for {progress.next.label}.</span>
              : progress.ready ? <span className={p.ready}>Every milestone is done.</span>
              : `${progress.current.done} of ${progress.current.total} milestones`}
          </div>
        </div>
      </div>

      {isOwner && formatDraft != null && (
        <div className={p.formatBox}>
          <FormatPicker value={formatDraft} onChange={setFormatDraft} label="Project format" disabled={busy} />
          <p className={p.note}>Work already done stays; milestones that don’t apply to the new format are hidden, not deleted.</p>
          <div className={p.advance}>
            <Button variant="primary" size="sm" disabled={busy || formatDraft === signals.project_type} onClick={saveFormat}>
              Make it a {formatDraft}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setFormatDraft(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {suggestion && (
        <div className={p.suggest} role="status">
          <Sparkles size={14} aria-hidden className={p.suggestIcon} />
          <div className={p.suggestText}>
            <strong>Looks like {suggestion.label}</strong> — {suggestion.reasons.join('; ')}.
            {!isOwner && <span className={p.note}> The project owner moves it.</span>}
          </div>
          {isOwner && (
            <div className={p.suggestActions}>
              <Button variant="primary" size="sm" disabled={busy} onClick={() => moveTo(suggestion.index)}>
                Move to {suggestion.label} <ArrowRight size={14} aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void notYet(suggestion.index)}>Not yet</Button>
            </div>
          )}
        </div>
      )}

      {(() => { const life = lifecycleOf(signals, progress, localDay()); return life ? (
        <PhaseTimeline spine={life.spine} stages={life.formatStages} progress={progress} selectedIndex={shown.index}
          onSelect={(i) => setSelected(i === progress.currentIndex ? null : i)} />
      ) : null; })()}

      <div className={p.cols}>
        <div>
          <div className={p.sectionTitle}>
            <Sub className={p.sectionHeading}>{isCurrent ? 'Milestones' : `${shown.label} milestones`}</Sub>
          </div>
          {milestonesInPath && shown.milestones.length > 0 ? (
            <>
              <p className={p.note}>
                {shown.done} of {shown.total} done · <a href="#guide">every step is in the Path below</a>
              </p>
              {(() => { const nextId = shown.milestones.find((m) => !m.done)?.id;
                return nextId ? <MilestoneList progress={progress} phaseIndex={shown.index} projectId={projectId} onNavigate={onNavigate} only={new Set([nextId])} /> : null; })()}
            </>
          ) : (
            <MilestoneList progress={progress} phaseIndex={shown.index} projectId={projectId} onNavigate={onNavigate} />
          )}
          <div className={p.advance}>
            {isOwner && isCurrent && progress.next && (
              <Button variant="primary" size="sm" disabled={busy} onClick={() => moveTo(progress.currentIndex + 1)}>
                Move to {progress.next.label} <ArrowRight size={14} aria-hidden />
              </Button>
            )}
            {isOwner && !isCurrent && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => moveTo(shown.index)}>
                {shown.index > progress.currentIndex ? `Jump to ${shown.label}` : `Back to ${shown.label}`}
              </Button>
            )}
            {!isOwner && isCurrent && progress.next && <span className={p.note}>The project owner moves it to {progress.next.label}.</span>}
            {!isCurrent && <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Current phase</Button>}
          </div>
        </div>

        <div>
          <div className={p.sectionTitle}>
            <Sub className={p.sectionHeading}>Toolkit</Sub>
            {isOwner && (
              <button type="button" role="switch" aria-checked={signals.unlock_all} className={p.switch} onClick={toggleUnlockAll}>
                <Lamp on={signals.unlock_all} small lit="var(--pa)" /> Open all
              </button>
            )}
          </div>
          <div className={p.bricks}>
            {progress.tools.filter((t) => placeShown(shape, t.place)).map((t) => <Brick key={t.id} tool={t} projectId={projectId} onNavigate={onNavigate} />)}
          </div>
        </div>
      </div>

      <PathBadges progress={progress} signals={signals} />

      {gate && (
        <PhaseGate
          fromPhase={progress.phases[progress.currentIndex].id}
          fromLabel={progress.phases[progress.currentIndex].label}
          toLabel={progress.phases[gate.index].label}
          items={gate.items}
          busy={busy}
          onCancel={() => setGate(null)}
          onPass={(d) => void passGate(d)}
        />
      )}
      {reveal && (
        <UnlockReveal phaseLabel={reveal.label} tools={reveal.tools} projectId={projectId} style={style} onNavigate={onNavigate} onClose={() => setReveal(null)} />
      )}
    </section>
  );
}

export function MilestoneList({ progress, phaseIndex, projectId, onNavigate, only }: {
  progress: ProjectProgress;
  phaseIndex: number;
  projectId: string;
  onNavigate?: (place: Place) => boolean;
  /** Only these milestones are drawn (the Path lists the ones no guide step stands for); "next" is still the phase's own. */
  only?: ReadonlySet<string>;
}) {
  // The crafts a milestone names are film crew: a pack without the production layer does not name them.
  const withProduction = usePackShape().layers.includes('production');
  const phase = progress.phases[phaseIndex];
  if (!phase.milestones.length) return <p className={p.note}>Nothing to track in this phase for this kind of project.</p>;
  // Only the next thing to do explains itself; the rest are names.
  const next = phase.milestones.find((m) => !m.done)?.id;
  return (
    <ul className={p.list}>
      {phase.milestones.filter((m) => !only || only.has(m.id)).map((m) => (
        <li key={m.id} className={`${p.milestone} ${m.done ? p.milestoneDone : ''} ${m.id === next ? p.milestoneNow : ''}`}>
          <span className={`${p.check} ${m.done ? p.checkDone : ''}`} aria-hidden><Check size={12} strokeWidth={3} /></span>
          <div style={{ minWidth: 0 }}>
            <div className={p.mLabel}>
              {m.label}
              <span className="sr-only">{m.notFor ? ' — not for this project' : m.done ? ' — done' : ' — to do'}</span>
            </div>
            {m.notFor && <div className={p.mHint}>Not for this project: its brief rules this out.</div>}
            {m.id === next && <div className={p.mHint}>{m.hint}</div>}
            {!m.done && m.detail && <div className={p.mDetail}>{m.detail}</div>}
            {m.id === next && withProduction && MILESTONE_ROLES[m.id]?.length > 0 && <div className={p.mWho}>Usually: {MILESTONE_ROLES[m.id].join(', ')}</div>}
            {!m.done && m.progress && (
              <ProgressBar value={m.progress.value} max={m.progress.of} label={`${m.label} progress`} tone="phase" size="sm" style={{ marginTop: 6 }} />
            )}
          </div>
          {!m.done && (
            <PlaceLink place={m.place} projectId={projectId} onNavigate={onNavigate} className={p.go} label={`Go: ${m.label}`}>Go</PlaceLink>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Landmarks, demoted (§6.4): a subset of milestones, collapsed at the panel's foot — never a second score beside the timeline. */
function PathBadges({ progress, signals }: { progress: ProjectProgress; signals: NonNullable<ProjectProgressState['signals']> }) {
  const badges = pathBadges(progress, finishSteps(signals), signals.project_type);
  if (!badges.length) return null;
  const earned = badges.filter((b) => b.earned).length;
  return (
    <details className={p.badges}>
      <summary className={p.badgesLabel}>Earned · {earned}/{badges.length} — landmarks</summary>
      <ul className={p.badgeList} aria-label="Landmarks of the path">
        {badges.map((b) => (
          <li key={b.id} title={b.hint} className={`${p.badge} ${b.earned ? p.badgeOn : ''}`}>
            {b.earned ? '✓ ' : ''}{b.label}<span className="sr-only">{b.earned ? ' — earned' : ` — ${b.hint}`}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
