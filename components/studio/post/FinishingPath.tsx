'use client';

// The finishing path (BACKLOG 3.52): the post stages, then the deliverables, for this project's format, each ticked only when the
// suite's own records say the work is real (lib/os/finish.ts; the database refuses Done otherwise). For the project and for the
// person looking: their part, by craft or by assignment. What stands in a step's way is a sentence with a Go to where it is fixed.
import { undoableDelete } from '@/lib/os/undo-rows';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Circle, CircleDashed, AlertTriangle, Link2, ListChecks, Paperclip, Plus, Route, Trash2, X } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { IconButton } from '@/components/ui/IconButton';
import { Select } from '@/components/ui/Select';
import { useConfirm } from '@/components/ui/Confirm';
import { PlaceLink } from '@/components/progress/Bricks';
import { useProgressContext } from '@/components/progress/LockedTool';
import { useMyRole } from '@/lib/roles/capabilities';
import { announceProgressChange, putStepFileBack } from '@/lib/supabase/progress';
import {
  canAddSteps, finishSteps, isMine, lookalikes, missingSteps, nextStep, oneFileNote, pathBadges, pathFor, setUpFailure, tally,
  type DeliverableKey, type FinishStep, type StepState,
} from '@/lib/os/finish';
import { checkDeliverable, hasSpec } from '@/lib/os/deliverable-specs';
import { CUT_KIND_LABEL, cutForDeliverable, cutKindOf } from '@/lib/studio/cuts';
import type { Place } from '@/lib/os/progress';
import { studio, usePostItems, useSignedUrls, mediaSrc, POST_STATUSES, type PostItem, type PostStatus } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { MediaPicker } from '../media/MediaPicker';
import { FileCheck } from './FileCheck';
import { cx } from '../ui';
import s from '../studio.module.css';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DiscSwitch, SteppedDisc } from '@/components/ui/DiscSwitch';

const STATUS_LABEL: Record<PostStatus, string> = { todo: 'To do', in_progress: 'In progress', review: 'In review', done: 'Done' };
const STATE_LABEL: Record<StepState, string> = { done: 'Done', lapsed: 'Proof gone', ready: 'Ready to tick', waiting: 'Waiting', needs: 'Work left' };

function StateIcon({ state }: { state: StepState }) {
  if (state === 'done') return <CheckCircle2 size={16} aria-hidden style={{ color: 'var(--ok)' }} />;
  if (state === 'lapsed') return <AlertTriangle size={16} aria-hidden style={{ color: 'var(--warn)' }} />;
  if (state === 'ready') return <Circle size={16} aria-hidden style={{ color: 'var(--accent)' }} />;
  return <CircleDashed size={16} aria-hidden style={{ color: 'var(--fg-dim)' }} />;
}

/** The steps whose file is a video or sound the header can describe; the first four are held to a mastering codec. */
const MASTERING_STEPS = new Set<string>(['master', 'picture-master', 'colour-grade']);
const PROBE_STEPS = new Set<string>([...MASTERING_STEPS, 'sound-mix', 'audio-stems', 'episode-file', 'screener', 'trailer', 'social-cut', 'cutdowns']);

export function FinishingPath({ items, people, onNavigate }: {
  items: ReturnType<typeof usePostItems>;
  people: Array<{ id: string; username: string }>;
  onNavigate?: (place: Place) => boolean;
}) {
  const { project, userId, isOwner, cuts, postNotes } = useStudio();
  const progressCtx = useProgressContext();
  const signals = progressCtx?.signals ?? null;
  const { toast } = useToast();
  const confirm = useConfirm();
  const me = useMyRole(project.id, userId);
  const [onlyMine, setOnlyMine] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const format = signals?.project_type ?? project.project_type ?? null;
  const path = pathFor(format);
  const steps = useMemo(() => finishSteps(signals), [signals]);
  const rowById = useMemo(() => new Map(items.rows.map((r) => [r.id, r])), [items.rows]);
  const missing = missingSteps(format, items.rows);
  // Asked only when it matters: someone who is not the owner, on a project with no step. null = not known (yet, or it failed).
  const empty = items.status === 'ready' && !items.rows.some((r) => r.step_key);
  const [had, setHad] = useState<{ projectId: string; value: boolean | 'failed' } | null>(null);
  const [attempt, setAttempt] = useState(0); // asks again: Retry, or a set-up the database refused
  useEffect(() => {
    if (isOwner || !empty) return;
    let off = false;
    studio.hasHadPostPath(project.id)
      .then((value) => { if (!off) setHad({ projectId: project.id, value }); })
      .catch(() => { if (!off) setHad({ projectId: project.id, value: 'failed' }); });
    // The answer is dropped with the question, so a path filled and emptied since is never judged by an old one.
    return () => { off = true; setHad(null); };
  }, [isOwner, empty, project.id, attempt]);
  const answer = had?.projectId === project.id ? had.value : null;
  const setUpBefore = typeof answer === 'boolean' ? answer : null;
  const badges = pathBadges(progressCtx?.progress ?? null, steps, format);

  // What a step needs is read by the database: ask again whenever something it reads changes here (a cut locked, a note resolved, a
  // step ticked by someone else). Other tools announce their own changes.
  const fingerprint = [
    items.rows.map((r) => `${r.id}:${r.status}:${r.asset_media_id ?? ''}:${r.asset_url ?? ''}`).sort().join(','),
    cuts.rows.map((c) => `${c.id}:${c.locked_at ? 1 : 0}`).sort().join(','),
    postNotes.rows.filter((n) => !n.resolved_at).length,
  ].join('|');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    announceProgressChange(project.id);
  }, [fingerprint, project.id]);

  if (!path.length) {
    return <p className={s.hint}>A {format ?? 'project'} finishes in its own deliverables, so it has no post path here. Your own items below still work.</p>;
  }

  const seed = async () => {
    if (seeding) return;
    setSeeding(true); // before the confirm, so a second click or a second tap cannot open a second batch
    const dupes = lookalikes(format, items.rows, missing);
    if (dupes.length > 0 && !await confirm({
      title: 'You already have some of these',
      message: `${dupes.map((d) => `“${d.trim()}”`).join(', ')} ${dupes.length === 1 ? 'is' : 'are'} typed by hand and stay as your own item${dupes.length === 1 ? '' : 's'}. The path adds its own step of the same name, which ticks only on real proof; remove yours when you no longer need it.`,
      confirmLabel: 'Set up the path',
    })) { setSeeding(false); return; }
    try {
      const rows = await studio.addPostItems(project.id, missing);
      rows.forEach((r) => items.upsertLocal(r));
      announceProgressChange(project.id);
      toast(`The ${format ?? ''} path is set up: ${rows.length} step${rows.length === 1 ? '' : 's'}.`.replace('  ', ' '), 'success');
    } catch (e) {
      const failure = setUpFailure(e);
      toast(failure.text, failure.kind);
      if (failure.alreadyThere) await items.reload();
      setAttempt((n) => n + 1);
    }
    finally { setSeeding(false); }
  };

  if (items.status === 'loading' || (!signals && progressCtx?.loading)) {
    return <Skeleton label="Loading the finishing path" height={160} radius="md" />;
  }

  if (!items.rows.some((r) => r.step_key)) {
    return (
      <EmptyState
        icon={<Route size={26} />}
        title={`The ${format ?? 'film'} path`}
        subtitle={`${path.filter((x) => x.kind === 'stage').map((x) => x.label).join(', ')}; then ${path.filter((x) => x.kind === 'deliverable').length} deliverables. Each step ticks only when the work behind it is real.`}
        action={canAddSteps(items.rows, isOwner, setUpBefore)
          ? <Button type="button" variant="primary" size="sm" onClick={() => void seed()} disabled={seeding}><Plus size={12} /> {seeding ? 'Setting up…' : 'Set up the path'}</Button>
          : setUpBefore ? <p className={s.hint}>This path was set up before and its steps were removed. Only the project owner can set it up again.</p>
          : answer === 'failed' ? <p className={s.hint}>Could not check whether you can set this path up. <Button type="button" variant="quiet" size="sm" onClick={() => setAttempt((n) => n + 1)}>Try again</Button></p>
          : undefined}
      />
    );
  }

  const mine = (st: FinishStep) => isMine(st, { userId, craft: me.craft, isOwner });
  const myPart = steps.filter(mine);
  const shown = onlyMine ? myPart : steps;
  const all = tally(steps);
  const mineTally = tally(myPart);
  const next = nextStep(steps);
  const earned = badges.filter((b) => b.earned);

  return (
    <div className={s.stack} style={{ gap: 18 }}>
      <section className={s.panel} aria-labelledby="path-title">
        <div className={s.panelTitle} id="path-title"><Route size={14} /> Finishing path · {format} · {all.done}/{all.total} done</div>
        <ProgressBar value={all.done} max={all.total} label="Finishing path progress" tone="ok" size="sm" />
        {next ? (
          <p className={s.pathNext}>
            <strong>Next: {next.label}.</strong>{' '}
            {next.state === 'ready' ? 'Nothing stands in the way: tick it.' : next.blockers[0]?.text}
            {next.state !== 'ready' && next.blockers[0]?.place && (
              <>{' '}<PlaceLink place={next.blockers[0].place} projectId={project.id} onNavigate={onNavigate} className={s.pathGo} label={`Go: ${next.blockers[0].text}`}>Go</PlaceLink></>
            )}
          </p>
        ) : <p className={s.pathNext}><strong>Every step is done.</strong> The film is finished and delivered.</p>}
        <div className={s.row} style={{ flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {!isOwner && (
            <span className={s.hint}>
              Your part{me.craft ? ` as ${me.craft}` : ''}: {mineTally.total ? `${mineTally.done} of ${mineTally.total} done` : 'none of these steps is usually yours'}
            </span>
          )}
          {!isOwner && myPart.length > 0 && (
            <DiscSwitch compact hideState label="Only mine" text="Only mine" on={onlyMine} onChange={setOnlyMine} />
          )}
          {missing.length > 0 && canAddSteps(items.rows, isOwner, setUpBefore) && (
            <Button type="button" variant="quiet" size="sm" onClick={() => void seed()} disabled={seeding}>
              <Plus size={12} /> Add {missing.length} missing step{missing.length === 1 ? '' : 's'}
            </Button>
          )}
        </div>
        {badges.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div className={s.hint} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}><Award size={12} aria-hidden /> Earned · {earned.length}/{badges.length}</div>
            <ul className={s.pathBadges} aria-label="Landmarks of the path">
              {badges.map((b) => (
                <li key={b.id} title={b.hint} className={cx(s.pathBadge, b.earned && s.pathBadgeOn)}>
                  {b.earned ? '✓ ' : ''}{b.label}<span className="sr-only">{b.earned ? ', earned' : `: ${b.hint}`}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className={s.postCols}>
        {(['stage', 'deliverable'] as const).map((kind) => {
          const list = shown.filter((st) => st.kind === kind);
          const t = tally(steps.filter((st) => st.kind === kind));
          return (
            <section key={kind} className={s.panel} aria-labelledby={`path-${kind}`}>
              <div className={s.panelTitle} id={`path-${kind}`}><ListChecks size={14} /> {kind === 'stage' ? 'Post stages' : 'Deliverables'} · {t.done}/{t.total}</div>
              {kind === 'deliverable' && <p className={s.hint} style={{ margin: '0 0 6px' }}>After the stages: each one is done when its file is attached.</p>}
              {list.length === 0 ? <p className={s.hint}>{onlyMine ? 'None of these is yours.' : 'None on this project.'}</p> : (
                <ol className={s.pathList}>
                  {list.map((st) => {
                    const row = rowById.get(st.id);
                    // The owner's part is all of it, so "Yours" would be on every row: for them it marks only what is assigned to them.
                    const tagMine = isOwner ? st.assignedTo === userId : mine(st);
                    return row ? <StepRow key={st.id} step={st} row={row} items={items} people={people} format={format} mine={tagMine} onNavigate={onNavigate} /> : null;
                  })}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function StepRow({ step, row, items, people, format, mine, onNavigate }: {
  step: FinishStep;
  row: PostItem;
  items: ReturnType<typeof usePostItems>;
  people: Array<{ id: string; username: string }>;
  format: string | null;
  mine: boolean;
  onNavigate?: (place: Place) => boolean;
}) {
  const { project, userId, isOwner, media, mediaById, cuts } = useStudio();
  const answers = useProgressContext()?.signals?.answers ?? null;
  const { toast } = useToast();
  const confirm = useConfirm();
  const [picking, setPicking] = useState(false);
  const [link, setLink] = useState('');
  const [linking, setLinking] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const canTick = step.state === 'ready' || step.status === 'done';
  const asset = row.asset_media_id ? mediaById.get(row.asset_media_id) : null;
  const signed = useSignedUrls([asset?.storage_path]);
  const fileUrl = asset ? mediaSrc(asset, signed) : row.asset_url;
  const probeable = step.asset && (asset ? asset.kind === 'video' || asset.kind === 'audio' : !!row.asset_url) && PROBE_STEPS.has(step.key);
  const specResult = asset && step.kind === 'deliverable' && hasSpec(step.key as DeliverableKey, format) ? checkDeliverable(step.key as DeliverableKey, asset, format) : null;
  const doneBy = row.done_by ? people.find((p) => p.id === row.done_by)?.username : null;
  const linkedCut = step.kind === 'deliverable' ? cutForDeliverable(cuts.rows, step.key) : null;
  // A waiting step says only what it waits on, in one line (its own work shows once those are done); the steps it waits on are on
  // this page, so they get no Go.
  const waitsOn = step.blockers.filter((b) => b.code.startsWith('after:'));
  const shownBlockers = step.state === 'waiting'
    ? [{ code: 'after', text: `Waits on ${waitsOn.map((b) => b.text.replace(/^Waits on /, '')).join(', ')}`, place: null }]
    : step.blockers;

  const save = async (patch: Partial<Pick<PostItem, 'status' | 'due_date' | 'assigned_to' | 'asset_media_id' | 'asset_url'>>) => {
    items.upsertLocal({ ...row, ...patch });
    try {
      items.upsertLocal(await studio.updatePostItem(row.id, patch, { format }));
      announceProgressChange(project.id);
      if (patch.status === 'done') toast(`${step.label}: done.`, 'success');
      return true;
    } catch (e) {
      items.upsertLocal(row);
      toast(e instanceof Error ? e.message : 'Could not save the step. Try again.', 'error');
      return false;
    }
  };
  const remove = async () => {
    if (!await confirm({ title: `Remove “${step.label}”?`, message: step.optional ? 'Remove it if this film has none. Set up the path again to bring it back. Ctrl/⌘ Z does too.' : 'It leaves the path; “Add missing steps” brings it back. Ctrl/⌘ Z does too.', confirmLabel: 'Remove' })) return;
    items.removeLocal(row.id);
    try { await undoableDelete({ label: `Removed “${step.label}”`, sources: [{ table: 'post_items', column: 'id', value: row.id }], remove: () => studio.deletePostItem(row.id), after: () => { items.upsertLocal(row); announceProgressChange(project.id); }, redoAfter: () => { items.removeLocal(row.id); announceProgressChange(project.id); } }); announceProgressChange(project.id); }
    catch (e) { items.upsertLocal(row); toast(e instanceof Error ? e.message : 'Could not remove the step. Try again.', 'error'); }
  };
  const attachLink = async () => {
    const url = link.trim();
    if (!/^https:\/\/\S+$/.test(url)) { toast('Paste an https link to the file (Drive, Frame.io, Vimeo…)', 'error'); return; }
    setLinking(true);
    if (await save({ asset_url: url, asset_media_id: null })) setLink('');
    setLinking(false);
  };
  const detach = async () => {
    if (row.status === 'done') { toast('Reopen the step before you take its file away.', 'error'); return; }
    const had = { asset_url: row.asset_url, asset_media_id: row.asset_media_id };
    const origin = undoOrigin();
    if (!await save({ asset_url: null, asset_media_id: null })) return;
    pushUndo(`Took the file off ${step.label}`, async () => {
      const back = await putStepFileBack(row.id, had);
      if (!back) throw new UndoRefused('That step has another file now, or was removed.');
      items.upsertLocal(back);
      announceProgressChange(project.id);
    }, origin);
  };

  return (
    <li className={cx(s.pathStep, step.state === 'done' && s.noteDone)} aria-label={`${step.label}: ${STATE_LABEL[step.state]}`}>
      <div className={s.pathStepHead}>
        <StateIcon state={step.state} />
        <span className={s.itemTitle} style={{ fontWeight: 600 }}>{step.label}</span>
        <span className={cx(s.pathState, s[`pathState_${step.state}`])}>{STATE_LABEL[step.state]}</span>
        {mine && <span className={s.pathMine}>Yours</span>}
        {isOwner && <IconButton size="sm" tone="danger" onClick={() => void remove()} label={`Remove ${step.label}`}><Trash2 size={12} aria-hidden /></IconButton>}
      </div>
      {step.state !== 'done' && <p className={s.hint} style={{ margin: '2px 0 0 23px' }}>{step.hint}</p>}
      {step.state === 'lapsed' && <p className={s.hint} style={{ margin: '2px 0 0 23px', color: 'var(--warn)' }}>It was ticked, but what proved it is gone, so it does not count. Put it back, or reopen the step.</p>}
      {shownBlockers.length > 0 && (
        <ul className={s.pathBlockers}>
          {shownBlockers.map((b) => (
            <li key={b.code}>
              {b.text}
              {b.place && b.place.kind === 'studio' && b.place.section !== 'pipeline' && <>{' '}<PlaceLink place={b.place} projectId={project.id} onNavigate={onNavigate} className={s.pathGo} label={`Go: ${b.text}`}>Go</PlaceLink></>}
            </li>
          ))}
        </ul>
      )}
      {linkedCut && <p className={s.hint} style={{ margin: '2px 0 0 24px' }}>Its cut: {linkedCut.title} ({CUT_KIND_LABEL[cutKindOf(linkedCut.kind)]})</p>}
      {step.state === 'done' && row.done_at && (
        <p className={s.hint} style={{ margin: '2px 0 0 23px' }}>Done {new Date(row.done_at).toLocaleDateString()}{doneBy ? ` by ${doneBy}` : ''}</p>
      )}
      {step.asset && (
        <div className={s.pathAsset}>
          {asset || row.asset_url ? (
            <span className={s.hint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Paperclip size={12} aria-hidden />
              {asset ? (asset.title || 'Library file') : <a href={row.asset_url!} target="_blank" rel="noreferrer noopener" style={{ color: 'var(--fg)' }}>{row.asset_url}</a>}
              <IconButton size="sm" tone="danger" onClick={() => void detach()} label={`Take the file off ${step.label}`}><X size={12} aria-hidden /></IconButton>
            </span>
          ) : (
            <div className={s.row} style={{ gap: 6, flexWrap: 'wrap' }}>
              <Button type="button" variant="quiet" size="sm" onClick={() => setPicking(true)}><Paperclip size={12} /> From the library</Button>
              <label className={s.srOnly} htmlFor={`asset-${row.id}`}>Link to {FILE_WORD(step)}</label>
              <Input id={`asset-${row.id}`} size="sm" style={{ flex: 1, minWidth: 160 }} placeholder="…or an https link" value={link} maxLength={2000}
                onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void attachLink(); }} />
              <Button type="button" variant="quiet" size="sm" onClick={() => void attachLink()} disabled={!link.trim() || linking} aria-label={`Attach the link to ${step.label}`}><Link2 size={12} /></Button>
            </div>
          )}
        </div>
      )}
      {specResult && (
        specResult.problems.length === 0
          ? <p className={s.hint} data-testid="spec-ok" style={{ margin: '2px 0 0 23px' }}>The file matches what this usually has to be.</p>
          : (
            <ul className={s.hint} data-testid="spec-problems" style={{ margin: '2px 0 0 23px', paddingLeft: 16, color: specResult.checked ? 'var(--warn)' : undefined }}>
              {specResult.problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )
      )}
      {probeable && <FileCheck url={fileUrl ?? null} mastering={MASTERING_STEPS.has(step.key)} answers={answers} />}
      <div className={s.pathMeta}>
        <SteppedDisc compact label={`Status of ${step.label}`} value={row.status}
          options={POST_STATUSES.map((st) => ({ value: st, label: STATUS_LABEL[st] + (st === 'done' && !canTick ? ' (not yet)' : ''), disabled: st === 'done' && !canTick }))}
          onChange={(st) => void save({ status: st })} />
        <Input type="date" size="sm" style={{ width: 150 }} aria-label={`Due date for ${step.label}`} value={row.due_date ?? ''}
          className={row.status !== 'done' && row.due_date && row.due_date < today ? s.overdue : undefined}
          onChange={(e) => void save({ due_date: e.target.value || null })} />
        <Select size="sm" style={{ width: 'auto' }} aria-label={`Owner of ${step.label}`} value={row.assigned_to ?? ''} onChange={(e) => void save({ assigned_to: e.target.value || null })}>
          <option value="">No owner</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
        </Select>
        <span className={s.hint}>Usually: {step.roles.join(', ')}</span>
      </div>
      {picking && (
        <MediaPicker
          title={`Attach ${FILE_WORD(step)}`}
          projectId={project.id}
          userId={userId}
          media={media}
          confirmLabel="Attach"
          onClose={() => setPicking(false)}
          onPick={async (ids) => {
            if (!ids[0] || !await save({ asset_media_id: ids[0], asset_url: null })) return;
            const note = oneFileNote(ids.length);
            if (note) toast(note, 'info');
          }}
        />
      )}
    </li>
  );
}

const FILE_WORD = (step: FinishStep) => step.assetLabel ?? 'the file';
