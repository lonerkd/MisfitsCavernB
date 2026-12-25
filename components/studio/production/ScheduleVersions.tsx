'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
import { useCallback, useMemo, useState } from 'react';
import { GitCompare, History, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { supabase } from '@/lib/supabase/client';
import { studio, type SceneRow, type ShootDay } from '@/lib/studio';
import { logActivity } from '@/lib/supabase/activity';
import { describeDiff, diffSchedules, parseSnapshot, restorePlan, type ScheduleSnapshot } from '@/lib/studio/schedule-versions';
import { autoVersionLabel, createScheduleVersionsApi, VERSION_LABEL_MAX, type ScheduleVersion } from '@/lib/studio/schedule-versions-api';

import b from './stripboard.module.css';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

const scheduleVersions = createScheduleVersionsApi(supabase);
const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const dateText = (d: string | null) => (d ? new Date(`${d}T00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'no date');

/**
 * Named versions of the schedule: save the board as it is, compare a version with the live board or with another version, restore one. Restoring
 * saves the live board as a version first, then puts each scene and day date back through the ordinary updates.
 */
export function ScheduleVersions({ projectId, live, canWrite, upsertScene, upsertDay, onAnnounce }: {
  projectId: string;
  live: ScheduleSnapshot;
  canWrite: boolean;
  upsertScene: (row: SceneRow) => void;
  upsertDay: (row: ShootDay) => void;
  onAnnounce: (text: string) => void;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<ScheduleVersion[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [comparing, setComparing] = useState<string | null>(null);
  // The other side of the comparison: '' is the live board, else another version's id.
  const [against, setAgainst] = useState('');

  // A failed load leaves the list unknown (null) and says why: "No versions yet" over versions that did not load is a lie.
  const load = useCallback(async () => {
    setLoadError(null);
    try { setVersions(await scheduleVersions.listVersions(projectId)); }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Couldn’t load the versions'); }
  }, [projectId]);
  const toggle = () => {
    if (!open && versions === null) void load();
    setOpen(!open);
  };

  const shown = comparing ? versions?.find((v) => v.id === comparing) ?? null : null;
  // A deleted or self-picked other side falls back to the live board.
  const other = shown && against !== shown.id ? versions?.find((v) => v.id === against) ?? null : null;
  const otherName = other ? `“${other.label}”` : 'live';
  const diff = useMemo(() => {
    const from = shown ? parseSnapshot(shown.snapshot) : null;
    const to = other ? parseSnapshot(other.snapshot) : live;
    return from && to ? diffSchedules(from, to) : null;
  }, [shown, other, live]);

  const save = async () => {
    setBusy(true);
    try {
      const v = await scheduleVersions.saveVersion(projectId, label, live);
      // Only added to a list that was read; an unread one is read again, so the rest are not left out.
      if (versions === null) void load(); else setVersions((cur) => [v, ...(cur ?? [])]);
      setLabel('');
      toast(`Saved “${v.label}”`, 'success');
      onAnnounce(`Saved schedule version ${v.label}.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save the version', 'error');
    }
    setBusy(false);
  };

  const remove = async (v: ScheduleVersion) => {
    if (!await confirm({ title: 'Delete this version?', message: `“${v.label}” is removed. Your live schedule isn’t touched. Ctrl/⌘ Z brings it back.`, confirmLabel: 'Delete', danger: true })) return;
    try {
      await undoableDelete({ label: `Deleted the version “${v.label}”`, sources: [{ table: 'schedule_versions', column: 'id', value: v.id }], remove: () => scheduleVersions.removeVersion(v.id), after: () => load(), redoAfter: () => { setVersions((cur) => (cur ?? []).filter((x) => x.id !== v.id)); setComparing((cur) => (cur === v.id ? null : cur)); } });
      setVersions((cur) => (cur ?? []).filter((x) => x.id !== v.id));
      if (comparing === v.id) setComparing(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t delete the version', 'error');
    }
  };

  const restore = async (v: ScheduleVersion) => {
    const snap = parseSnapshot(v.snapshot);
    if (!snap) { toast('That version is unreadable, so it can’t be restored.', 'error'); return; }
    const plan = restorePlan(snap, live);
    if (!plan.moves.length && !plan.dates.length) { toast('The schedule already matches this version.', 'info'); return; }
    const parts = [
      plan.moves.length ? `${plan.moves.length} scene${plan.moves.length === 1 ? '' : 's'} move back` : '',
      plan.dates.length ? `${plan.dates.length} day date${plan.dates.length === 1 ? '' : 's'} change` : '',
    ].filter(Boolean).join(' and ');
    if (!await confirm({
      title: `Restore “${v.label}”?`,
      message: `${parts}. The schedule as it is now is saved as a version first, so you can come back to it.${plan.gone ? ` ${plan.gone} scene${plan.gone === 1 ? ' in this version is' : 's in this version are'} gone from the script and stay${plan.gone === 1 ? 's' : ''} out.` : ''}`,
      confirmLabel: 'Restore',
      danger: false,
    })) return;
    setBusy(true);
    try {
      // Nothing is lost: the live board is saved first, and if that fails the restore does not start.
      const auto = await scheduleVersions.saveVersion(projectId, autoVersionLabel(v.label), live, true);
      setVersions((cur) => [auto, ...(cur ?? [])]);
    } catch (e) {
      toast(`${e instanceof Error ? e.message : 'Couldn’t save the current schedule'}. Nothing was restored.`, 'error');
      setBusy(false);
      return;
    }
    let failed = 0;
    for (const m of plan.moves) {
      try { upsertScene(await studio.updateScene(m.id, { shoot_day: m.to })); } catch { failed++; }
    }
    for (const d of plan.dates) {
      try { upsertDay(await studio.setShootDayDate(projectId, d.day, d.to)); } catch { failed++; }
    }
    setBusy(false);
    setComparing(null);
    if (failed) toast(`Restored with ${failed} change${failed === 1 ? '' : 's'} that couldn’t be written. Try again.`, 'error');
    else { logActivity(`restored the schedule version “${v.label}”`, 'project', projectId); toast(`Restored “${v.label}”`, 'success'); onAnnounce(`Restored schedule version ${v.label}.`); }
  };

  return (
    <div className={b.versions}>
      <Button type="button" variant="quiet" size="sm" aria-expanded={open} aria-controls="schedule-versions" onClick={toggle}>
        <History size={12} aria-hidden /> Versions{versions && versions.length ? ` (${versions.length})` : ''}
      </Button>
      {open && (
        <div id="schedule-versions" className={b.versionsPanel} role="region" aria-label="Schedule versions">
          {canWrite ? (
            <form className={b.versionsSave} onSubmit={(e) => { e.preventDefault(); void save(); }}>
              <Input size="sm" aria-label="Version name" placeholder="Name this version, e.g. Locations first" maxLength={VERSION_LABEL_MAX} value={label} onChange={(e) => setLabel(e.target.value)} />
              <Button type="submit" variant="quiet" size="sm" disabled={busy || !label.trim()}><Save size={12} aria-hidden /> Save a version</Button>
            </form>
          ) : (
            <p className={b.hint}>Saving and restoring versions is for the owner, and for leads and contributors on a project that isn’t private.</p>
          )}
          {versions === null && !loadError && <SkeletonList label="Loading schedule versions" rows={2} height={44} />}
          {versions === null && loadError && <p className={b.hint} role="alert">{loadError} <Button type="button" variant="quiet" size="sm" onClick={() => void load()}>Try again</Button></p>}
          {versions && versions.length === 0 && <p className={b.hint}>No versions yet. Save one before you try a different order.</p>}
          {versions && versions.length > 0 && (
            <ul className={b.versionList} aria-label="Saved versions">
              {versions.map((v) => (
                <li key={v.id} className={b.versionRow} data-testid="schedule-version">
                  <span className={b.versionName}>{v.label}{v.auto && <em> · auto-saved</em>}</span>
                  <span className={b.hint}>{when(v.created_at)}</span>
                  <Button type="button" variant="quiet" size="sm" aria-pressed={comparing === v.id} aria-label={`Compare “${v.label}” with the live schedule`} onClick={() => { setAgainst(''); setComparing(comparing === v.id ? null : v.id); }}><GitCompare size={12} aria-hidden /> Compare</Button>
                  {canWrite && <Button type="button" variant="quiet" size="sm" disabled={busy} aria-label={`Restore “${v.label}”`} onClick={() => void restore(v)}><RotateCcw size={12} aria-hidden /> Restore</Button>}
                  {canWrite && <Button type="button" variant="quiet" size="sm" disabled={busy} aria-label={`Delete “${v.label}”`} onClick={() => void remove(v)}><Trash2 size={12} aria-hidden /></Button>}
                </li>
              ))}
            </ul>
          )}
          {shown && (
            <div className={b.versionDiff} role="region" aria-label={`“${shown.label}” compared with ${other ? otherName : 'the live schedule'}`}>
              {versions && versions.length > 1 && (
                <Select size="sm" aria-label={`Compare “${shown.label}” against`} value={other?.id ?? ''} onChange={(e) => setAgainst(e.target.value)}>
                  <option value="">The live schedule</option>
                  {versions.filter((v) => v.id !== shown.id).map((v) => <option key={v.id} value={v.id}>{v.label} · {when(v.created_at)}</option>)}
                </Select>
              )}
              <strong>“{shown.label}” → {otherName}: {diff ? describeDiff(diff) : 'unreadable'}</strong>
              {diff && !diff.same && (
                <ul>
                  {diff.moved.map((m) => <li key={m.id}>Scene {m.scene_number}: day {m.from} → day {m.to}</li>)}
                  {diff.added.map((m) => <li key={m.id}>Scene {m.scene_number} is only in {other ? otherName : 'the live schedule'}, on day {m.day}</li>)}
                  {diff.removed.map((m) => <li key={m.id}>Scene {m.scene_number} (day {m.day}) is only in “{shown.label}”</li>)}
                  {diff.dates.map((d) => <li key={d.day}>Day {d.day} date: {dateText(d.from)} → {dateText(d.to)}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
