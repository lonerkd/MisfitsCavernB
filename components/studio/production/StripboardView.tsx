'use client';

import { sceneLabel } from '@/lib/studio/scene-label';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOnChange } from '@/lib/hooks/useOnChange';
import Link from 'next/link';
import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, Minus, PanelRightOpen, Plus, Printer, Wand2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useProject } from '@/lib/os';
import { logActivity } from '@/lib/supabase/activity';
import { patchProjectSettings } from '@/lib/supabase/progress';
import { money, studio, useCallSheets, useProjectLocations, useShootDays, type SceneRow } from '@/lib/studio';
import { costNote, type SceneCosts } from '@/lib/studio/scene-cost';
import { lightNoteText } from '@/lib/film/days';
import { deviceZone, filmDays } from '@/lib/film/studio';
import { DEFAULT_DAY_CAPACITY_EIGHTHS, eighthsOf, packShootDays } from '@/lib/studio/shoot-days';
import { Sky } from '@/components/film/Sky';
import { lightNoteBrief } from '@/lib/film/sky';
import { placeResolver } from '@/lib/film/places';
import { scheduleDoc } from '@/lib/studio/schedule-print';
import { printDocument } from '@/lib/print/print';
import { PrintButton } from '@/components/ui/PrintButton';
import { oneLinerDoc } from '@/lib/studio/oneliner-print';
import { dayTargets, firstUnusedDay, insertBlocked } from '@/lib/studio/day-moves';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { buildBoard, dayOutOfDays, pages, stripKind, STRIP_LABEL, type StripKind } from '@/lib/studio/stripboard';
import { proposeBoard } from '@/lib/studio/stripboard-proposal';
import type { ProjectSettings } from '@/lib/types/settings';
import { readable } from '@/lib/util/color';
import { useStudio } from '../StudioContext';
import { useCanShape } from '@/lib/brief';
import { cx } from '../ui';
import { WideView } from '@/components/phone/WideView';
import { TabStrip } from '@/components/ui/TabStrip';
import { LongListNav, useLongListChoice } from '@/components/ui/LongListNav';
import { findJumpTarget } from '@/lib/ui/long-list';
import { DoodTable } from './DoodTable';
import { useRehearsalDays } from './useRehearsalDays';
import { canWriteVersions, takeSnapshot } from '@/lib/studio/schedule-versions';
import { lazyPanel } from '@/components/ui/lazyPanel';

// Loaded when the Schedule opens, not with every Studio tab.
const ScheduleVersions = lazyPanel(() => import('./ScheduleVersions').then((m) => m.ScheduleVersions));
import s from '../studio.module.css';
import b from './stripboard.module.css';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PillZone } from '@/components/island/PillZone';

// Strip colours follow the paper stripboard: white/yellow/blue/green,
// darkened to sit on the suite's ink background.
const KIND_COLOR: Record<StripKind, string> = { 'int-day': '#f6f3e6', 'ext-day': '#f3cf55', 'int-night': '#a9c0f5', 'ext-night': '#93dcae' };
const STATUS_ORDER = ['planned', 'shot', 'wrapped'] as const;
type Status = (typeof STATUS_ORDER)[number];


/**
 * The shooting schedule as a stripboard: drag scenes between days (or
 * Alt+←/→ on a focused strip), see each day's pages against the crew's day,
 * company moves and who's called; cycle a scene planned → shot → wrapped.
 */
export function StripboardView({ elementCounts, costs }: { elementCounts: Map<string, number>; costs: SceneCosts | null }) {
  const { project, scenes, isOwner, castOf: castOfScene, openCard, doubtfulSceneOrdinals, followScene, attendScene } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  // Matches the schedule_versions write policies (internal.can_shape_project): the owner, or a confirmed lead or contributor on a project that is not private.
  const shapes = useCanShape(project.id, isOwner);
  const canVersion = canWriteVersions(isOwner, shapes, project.visibility);
  const confirm = useConfirm();
  const sheets = useCallSheets(project.id);
  const shootDays = useShootDays(project.id);
  const places = useProjectLocations(project.id);
  // A sent call sheet fixes its day's number (the database refuses to change it); auto-schedule leaves that day as it is.
  const sentDays = useMemo(() => new Set(sheets.rows.filter((r) => r.issued_at).map((r) => r.shoot_day)), [sheets.rows]);
  const settings = (project.settings ?? {}) as ProjectSettings;
  const [capacity, setCapacity] = useState(settings.dayLengthEighths ?? DEFAULT_DAY_CAPACITY_EIGHTHS);
  const [view, setView] = useState<'board' | 'dood'>('board');
  const [dragId, setDragId] = useState<string | null>(null);
  // A whole day in the hand (dragged by its grip); scenes and days never drag at once.
  const [dragDay, setDragDay] = useState<number | null>(null);
  const [dropDay, setDropDay] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState('');
  const stripRefs = useRef(new Map<string, HTMLLIElement>());
  const [density, setDensity] = useLongListChoice('mc_longlist_density', ['comfortable', 'compact'], 'comfortable');
  const dragIdRef = useRef<string | null>(null);
  const draggedAtRef = useRef(Number.NEGATIVE_INFINITY);
  // Linked split screen: the script's scene is a strip, so following it
  // leaves the day-out-of-days table for the board and brings the strip
  // into view — never mid-drag, when the board is in the person's hand.
  useOnChange(followScene, (f) => { if (f) setView('board'); });
  useEffect(() => {
    if (!followScene || dragIdRef.current) return;
    const raf = requestAnimationFrame(() => {
      if (dragIdRef.current) return;
      stripRefs.current.get(followScene.sceneId)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    });
    return () => cancelAnimationFrame(raf);
  }, [followScene]);

  const list = scenes.rows.map((sc) => ({ ...sc, doubtful: sc.ordinal != null && doubtfulSceneOrdinals.has(sc.ordinal) }));
  const placeOf = useMemo(() => placeResolver(places.rows), [places.rows]);
  const board = useMemo(() => buildBoard(list, capacity, castOfScene, placeOf), [list, capacity, castOfScene, placeOf]);
  const dood = useMemo(() => dayOutOfDays(board), [board]);
  const doodCast = useMemo(() => dood.map((r) => r.name), [dood]);
  const rehearsals = useRehearsalDays(doodCast);
  // Dispersal (D-3): while the board is still one undifferentiated day and no call sheet has
  // been sent, the script itself offers a first board — proposeBoard's packing, which on a
  // location-rich script runs far shorter than auto-schedule's one-location-per-day packing.
  // The offer is a suggestion: nothing moves until someone takes it.
  const [offerDismissed, setOfferDismissed] = useState(false);
  const proposal = useMemo(() => proposeBoard(list, capacity, placeOf), [list, capacity, placeOf]);
  const boardIsOneDay = useMemo(() => new Set(list.map((sc) => sc.shoot_day ?? 1)).size <= 1, [list]);
  const offer = !offerDismissed && sheets.status === 'ready' && sentDays.size === 0 && list.length >= 2 && boardIsOneDay && proposal.length >= 2 ? proposal : null;
  const applyProposal = async () => {
    if (!offer) return;
    const origin = undoOrigin();
    setBusy(true);
    let failed = 0;
    const moved: Array<{ id: string; was: number | null; now: number }> = [];
    for (const d of offer) {
      for (const id of d.sceneIds) {
        const sc = list.find((x) => x.id === id);
        if (!sc || (sc.shoot_day ?? 1) === d.day) continue;
        try {
          scenes.upsertLocal(await studio.updateScene(id, { shoot_day: d.day }));
          moved.push({ id, was: sc.shoot_day ?? null, now: d.day });
        } catch { failed++; }
      }
    }
    setBusy(false);
    if (moved.length) pushAutoUndo(moved, origin);
    if (failed) toast(`${failed} scene${failed === 1 ? '' : 's'} couldn’t be moved. The rest are scheduled.`, 'error');
    else toast(`Scheduled ${offer.length} shoot day${offer.length === 1 ? '' : 's'} from your script`, 'success');
  };
  // Each day as the film graph sees it: its date, where it shoots, the light there, what fights it.
  const film = useMemo(
    () => new Map(filmDays({ scenes: list, days: shootDays.rows, places: places.rows, sheets: sheets.rows, viewerZone: deviceZone() }).map((d) => [d.number, d])),
    [list, shootDays.rows, places.rows, sheets.rows],
  );
  const dateOf = useMemo(() => new Map(Array.from(film.values()).filter((d) => d.date).map((d) => [d.number, d.date as string])), [film]);
  const liveSnapshot = useMemo(() => takeSnapshot(list, shootDays.rows), [list, shootDays.rows]);
  const wrapped = list.filter((sc) => sc.status === 'wrapped').length;
  const totalEighths = list.reduce((n, sc) => n + eighthsOf(sc.est_duration), 0);

  // An undo puts a scene back only if it still holds what that action left it with (one conditional write), so it never
  // overwrites a newer move or status from another device or a later action of your own.
  const putBack = async (id: string, now: Partial<Pick<SceneRow, 'shoot_day' | 'status'>>, was: Partial<Pick<SceneRow, 'shoot_day' | 'status'>>) => {
    const row = await studio.updateSceneIf(id, now, was);
    if (!row) throw new UndoRefused('That scene has been changed since (or you can no longer edit it), so nothing was put back.');
    scenes.upsertLocal(row);
  };

  // Auto-schedule's undo puts back each scene it moved, one conditional write each. A scene changed since is left alone and
  // counted; one that failed for another reason (a dropped connection) is kept in a fresh undo, so it can be retried.
  const pushAutoUndo = (moved: Array<{ id: string; was: number | null; now: number }>, origin: ReturnType<typeof undoOrigin>) => {
    pushUndo(`Auto-scheduled ${moved.length} scene${moved.length === 1 ? '' : 's'}`, async () => {
      const retry: typeof moved = [];
      let changed = 0;
      for (const m of moved) {
        try { await putBack(m.id, { shoot_day: m.now }, { shoot_day: m.was }); }
        catch (e) { if (e instanceof UndoRefused) changed++; else retry.push(m); }
      }
      if (retry.length) pushAutoUndo(retry, origin);
      if (retry.length || changed) {
        const parts = [changed ? `${changed} scene${changed === 1 ? ' was' : 's were'} changed since and left as they are` : '', retry.length ? `${retry.length} couldn’t be put back. Press Ctrl Z again to retry` : ''].filter(Boolean);
        throw new UndoRefused(`${parts.join('; ')}.`);
      }
    }, origin, undefined, async () => {
      // The same conditional writes, the other way: a scene changed since the undo is left alone and counted, and the
      // ones that did move again get a fresh undo of their own, so a partial redo is never stranded.
      const done: typeof moved = [];
      let changed = 0;
      let failed = 0;
      for (const m of moved) {
        try { await putBack(m.id, { shoot_day: m.was }, { shoot_day: m.now }); done.push(m); }
        catch (e) { if (e instanceof UndoRefused) changed++; else failed++; }
      }
      if (changed || failed) {
        if (done.length) pushAutoUndo(done, origin);
        const parts = [changed ? `${changed} scene${changed === 1 ? ' was' : 's were'} changed since and left as they are` : '', failed ? `${failed} could not be moved again` : ''].filter(Boolean);
        throw new UndoRefused(`${parts.join('; ')}.`);
      }
    });
  };

  const moveTo = async (sc: SceneRow, day: number, refocus = false) => {
    if (!Number.isInteger(day) || day < 1 || day === (sc.shoot_day ?? 1)) return;
    const origin = undoOrigin(); // before the first await: where this was done
    const before = sc;
    scenes.upsertLocal({ ...sc, shoot_day: day, updated_at: new Date().toISOString() });
    setAnnounce(`Scene ${sceneLabel(sc)} moved to day ${day}.`);
    if (refocus) requestAnimationFrame(() => stripRefs.current.get(sc.id)?.focus());
    try {
      scenes.upsertLocal(await studio.updateScene(sc.id, { shoot_day: day }));
      pushUndo(`Moved scene ${sceneLabel(sc)} to day ${day}`, () => putBack(sc.id, { shoot_day: day }, { shoot_day: before.shoot_day ?? null }), origin, undefined, () => putBack(sc.id, { shoot_day: before.shoot_day ?? null }, { shoot_day: day }));
    } catch (e) {
      scenes.upsertLocal({ ...before, updated_at: new Date().toISOString() });
      toast(e instanceof Error ? e.message : 'Couldn’t move the scene', 'error');
    }
  };

  const setDate = async (day: number, value: string) => {
    const next = value || null;
    if ((dateOf.get(day) ?? null) === next) return;
    try {
      shootDays.upsertLocal(await studio.setShootDayDate(project.id, day, next));
      setAnnounce(next ? `Day ${day} is ${new Date(`${next}T00:00`).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}.` : `Day ${day} has no date.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save the date', 'error');
    }
  };

  // Moving a whole day (the 1st AD's swap): its scenes and draft call sheet go to the other day's place, the days
  // between step along, numbers and dates stay. The database refuses to shift a day with a sent call sheet.
  const moveDay = async (from: number, to: number, record = true, insert = false) => {
    const origin = undoOrigin();
    setBusy(true);
    try {
      await studio.moveShootDay(project.id, from, to);
      await Promise.all([scenes.reload(), sheets.reload()]);
      setAnnounce(insert ? `An empty Day ${to} is in place; the days after it moved one later.` : `Day ${from}'s scenes are now Day ${to}.`);
      if (record) pushUndo(insert ? `Added an empty Day ${to}` : `Moved Day ${from} to Day ${to}`, () => moveDay(to, from, false), origin, undefined, () => moveDay(from, to, false, insert));
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-day="${to}"] [data-move="${to < from ? 'earlier' : 'later'}"]`)?.focus());
    } catch (e) {
      if (!record) throw new UndoRefused(e instanceof Error ? e.message : 'Couldn’t move the day back');
      toast(e instanceof Error ? e.message : 'Couldn’t move the day', 'error');
    } finally {
      setBusy(false);
    }
  };

  // An empty day before Day N: the first unused number moves into N's place (move_shoot_day), so Day N and every
  // later day, with their scenes and draft sheets, step one later. Nothing booked rides along with the empty number.
  const endDay = () => firstUnusedDay(list.map((sc) => sc.shoot_day ?? 1), sheets.rows.map((r) => r.shoot_day), shootDays.rows.map((r) => r.day_number));
  const insertDayBefore = (day: number) => moveDay(endDay(), day, true, true);

  const cycleStatus = async (sc: SceneRow) => {
    const cur = (STATUS_ORDER as readonly string[]).includes(sc.status ?? '') ? (sc.status as Status) : 'planned';
    const next = STATUS_ORDER[(STATUS_ORDER.indexOf(cur) + 1) % STATUS_ORDER.length];
    const origin = undoOrigin();
    try {
      scenes.upsertLocal(await studio.updateScene(sc.id, { status: next }));
      pushUndo(`Scene ${sceneLabel(sc)} set to ${next}`, () => putBack(sc.id, { status: next }, { status: sc.status ?? 'planned' }), origin, undefined, () => putBack(sc.id, { status: sc.status ?? 'planned' }, { status: next }));
      setAnnounce(`Scene ${sceneLabel(sc)}: ${next}.`);
      if (next === 'wrapped') logActivity(`wrapped scene ${sceneLabel(sc)} "${sc.heading ?? sc.title}"`, 'scene', sc.id, { project_id: project.id });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t update', 'error');
    }
  };

  const changeCapacity = async (next: number) => {
    const value = Math.min(160, Math.max(8, next));
    const prev = capacity;
    setCapacity(value);
    try {
      await patchProjectSettings(project.id, { dayLengthEighths: value });
      await refreshProject(project.id);
    } catch (e) {
      setCapacity(prev);
      toast(e instanceof Error ? e.message : 'Couldn’t save the day length', 'error');
    }
  };

  const autoSchedule = async () => {
    // Without the call sheets we cannot tell which days are sent, so nothing is repacked.
    if (sheets.status !== 'ready') { toast(sheets.status === 'error' ? 'The call sheets didn’t load, so nothing was moved. Reload and try again.' : 'Still loading the call sheets. Try again in a moment.', sheets.status === 'error' ? 'error' : 'info'); return; }
    const plan = packShootDays(list, capacity, placeOf, sentDays);
    const sent = Array.from(sentDays).sort((a, b) => a - b);
    const staying = list.filter((sc) => sentDays.has(sc.shoot_day ?? 1));
    const keptDays = new Set(staying.map((sc) => sc.shoot_day ?? 1)).size;
    const free = list.length - staying.length;
    const freeDays = plan.days - keptDays;
    const keptNote = sent.length ? ` Day${sent.length === 1 ? '' : 's'} ${sent.join(', ')} stay${sent.length === 1 ? 's' : ''} as ${sent.length === 1 ? 'it is' : 'they are'}: the call sheet has been sent.` : '';
    if (!plan.updates.length) {
      const why = !free ? 'Nothing to move.' : `${sent.length ? 'The other scenes are already' : 'Already'} grouped by location: ${freeDays} shoot day${freeDays === 1 ? '' : 's'}.`;
      toast(why + keptNote, 'info');
      return;
    }
    if (!await confirm({
      title: 'Auto-schedule?',
      message: `Groups ${free} scene${free === 1 ? '' : 's'} by location into ${freeDays} day${freeDays === 1 ? '' : 's'} of up to ${pages(capacity)} pages, day scenes before night. ${plan.updates.length} scene${plan.updates.length === 1 ? '' : 's'} will move. You can drag any of them back.${keptNote}`,
      confirmLabel: 'Reschedule',
      danger: false,
    })) return;
    // A sheet may have been sent while the dialog was open: read again, and stop if the sent days are not the same.
    try {
      const now = (await studio.listCallSheets(project.id)).filter((r) => r.issued_at).map((r) => r.shoot_day);
      if (now.length !== sentDays.size || now.some((d) => !sentDays.has(d))) {
        await sheets.reload();
        toast('A call sheet changed while you were deciding, so nothing was moved. Run auto-schedule again.', 'info');
        return;
      }
    } catch {
      toast('Couldn’t check the call sheets, so nothing was moved. Try again.', 'error');
      return;
    }
    const origin = undoOrigin();
    setBusy(true);
    let failed = 0;
    const moved: Array<{ id: string; was: number | null; now: number }> = [];
    for (const u of plan.updates) {
      try {
        const was = list.find((x) => x.id === u.id)?.shoot_day ?? null;
        scenes.upsertLocal(await studio.updateScene(u.id, { shoot_day: u.shoot_day }));
        moved.push({ id: u.id, was, now: u.shoot_day });
      } catch { failed++; }
    }
    setBusy(false);
    if (moved.length) pushAutoUndo(moved, origin);
    toast(failed ? `${failed} scene${failed === 1 ? '' : 's'} couldn’t be moved. Try again.` : `Scheduled ${plan.days} shoot day${plan.days === 1 ? '' : 's'} with scenes`, failed ? 'error' : 'success');
  };

  const print = () => {
    const ok = printDocument(scheduleDoc({
      project: project.title,
      accent: project.accent_color, logo: project.logo_url,
      days: board.map((d) => ({
        day: d.day,
        date: dateOf.get(d.day) ? new Date(`${dateOf.get(d.day)}T00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : null,
        pages: pages(d.eighths),
        locations: d.locations.length,
        scenes: d.scenes.map((sc) => ({ number: sceneLabel(sc), heading: sc.heading ?? sc.title ?? '', kind: STRIP_LABEL[stripKind(sc)], cast: castOfScene(sc), pages: pages(eighthsOf(sc.est_duration)), status: sc.status ?? 'planned' })),
      })),
      totalScenes: list.length,
      totalPages: pages(totalEighths),
      generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    }));
    if (!ok) toast('Couldn’t open the print dialog.', 'error');
  };

  // The one-liner: one line per scene in shooting order, as paper, PDF or CSV.
  const oneLiner = () => oneLinerDoc({
    project: project.title,
    accent: project.accent_color, logo: project.logo_url,
    days: board.map((d) => ({
      day: d.day,
      date: dateOf.get(d.day) ?? null,
      eighths: d.eighths,
      scenes: d.scenes.map((sc) => ({ number: sceneLabel(sc), heading: sc.heading ?? sc.title ?? '', kind: stripKind(sc), cast: castOfScene(sc), eighths: eighthsOf(sc.est_duration) })),
    })),
    generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
  });

  // One set of drop handlers for every day; the day comes from the section's data-day.
  const dayOf = (e: React.DragEvent) => Number((e.currentTarget as HTMLElement).dataset.day);
  const onDayDragOver = (e: React.DragEvent) => {
    // The ref, not the state: a drag that moves quickly reaches the first dragover before dragId has re-rendered, and a
    // dragover that is not cancelled makes the day an invalid drop target (the drop never fires).
    if (!dragIdRef.current && !dragId && dragDay == null) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    const day = dayOf(e);
    if (dropDay !== day) setDropDay(day);
  };
  const onDayDragLeave = (e: React.DragEvent) => {
    if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) return;
    const day = dayOf(e);
    setDropDay((d) => (d === day ? null : d));
  };
  const onDayDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const day = dayOf(e);
    if (dragDay != null) {
      const from = dragDay;
      setDragDay(null); setDropDay(null);
      // A day dropped past the end goes to the last day's place; dropped on itself, nothing moves.
      const to = Math.min(day, board.length);
      if (to !== from && !dayTargets(from, board.length, sentDays).find((t) => t.day === to)?.blocked) void moveDay(from, to);
      else if (to !== from) toast(dayTargets(from, board.length, sentDays).find((t) => t.day === to)?.blocked ?? 'That day can’t move there', 'info');
      return;
    }
    const sc = list.find((x) => x.id === (e.dataTransfer.getData('text/plain') || dragIdRef.current || dragId));
    dragIdRef.current = null; draggedAtRef.current = e.timeStamp;
    setDragId(null); setDropDay(null);
    if (sc) void moveTo(sc, day);
  };

  return (
    <div className={s.panel}>
      <div className={b.bar}>
        <div>
          <div className={b.title}><Calendar size={14} aria-hidden /> Stripboard</div>
          <div className={b.summary}>{list.length} scene{list.length === 1 ? '' : 's'} · {pages(totalEighths)} pages · {board.filter((d) => d.scenes.length).length} shoot day{board.filter((d) => d.scenes.length).length === 1 ? '' : 's'} · {wrapped} wrapped</div>
        </div>
        <span className={b.spacer} />
        <TabStrip label="Schedule view" value={view} onChange={setView} options={[
          { value: 'board', label: 'Strips' },
          { value: 'dood', label: 'Day out of days' },
        ]} />
        <div className={b.stepper} role="group" aria-label="Pages per shoot day">
          <IconButton size="sm" round label="Shorter day" disabled={!isOwner || capacity <= 8} onClick={() => void changeCapacity(capacity - 4)}><Minus size={12} aria-hidden /></IconButton>
          <span className={b.stepValue} title={isOwner ? 'How many pages the crew shoots in a day' : 'Set by the project owner'}>{pages(capacity)} pp / day</span>
          <IconButton size="sm" round label="Longer day" disabled={!isOwner || capacity >= 160} onClick={() => void changeCapacity(capacity + 4)}><Plus size={12} aria-hidden /></IconButton>
        </div>
        <Button type="button" variant="quiet" size="sm" onClick={autoSchedule} disabled={busy || !list.length}><Wand2 size={12} aria-hidden /> {busy ? 'Scheduling…' : 'Auto-schedule'}</Button>
        <Button type="button" variant="quiet" size="sm" onClick={print} disabled={!list.length}><Printer size={12} aria-hidden /> Print</Button>
        {list.length > 0 && (
          <div role="group" aria-label="One-liner report" className={b.report}>
            <span className={b.summary}>One-liner</span>
            <PrintButton build={oneLiner} label="One-liner" />
          </div>
        )}
      </div>

      {offer && (
        <section aria-label="A first board from your script" style={{ marginBottom: 12, border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 14, padding: '12px 12px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 600 }}>A first board: {offer.length} days</div>
            <div className={s.hint}>{list.length} scenes placed across {new Set(offer.flatMap((d) => d.locations)).size} locations, grouped by location, day before night. It comes from your script, so there’s no typing.</div>
          </div>
          <span className={b.spacer} />
          <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={() => void applyProposal()}>{busy ? 'Scheduling…' : 'Use this board'}</Button>
          <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={() => setOfferDismissed(true)}>Not now</Button>
        </section>
      )}

      <div style={{ marginBottom: 12 }}>
        <ScheduleVersions key={project.id} projectId={project.id} live={liveSnapshot} canWrite={canVersion} upsertScene={scenes.upsertLocal} upsertDay={shootDays.upsertLocal} onAnnounce={setAnnounce} />
      </div>

      <div aria-live="polite" className="sr-only">{announce}</div>

      {view === 'board' ? (
        <>
          {list.length >= 20 && (
            <LongListNav className={b.sheetNav} label="Scene strips" jumpLabel="Jump to scene" jumpPlaceholder="Jump to scene… (12, cave)"
              onJump={(q) => {
                const at = findJumpTarget(list.map((sc) => ({ label: sceneLabel(sc), heading: sc.heading ?? sc.title ?? '' })), q);
                if (at < 0) return false;
                const el = stripRefs.current.get(list[at].id);
                el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
                el?.focus({ preventScroll: true });
                return true;
              }}
              density={density} onDensity={setDensity} />
          )}
          <p className={b.hint} id="strip-help" style={{ margin: '0 0 12px' }}>Drag a strip to another day, or focus it and press Alt+← / Alt+→. The dot marks planned → shot → wrapped.</p>
          <WideView id="stripboard" what="more shoot days at once">
          <div className={cx(b.board, density === 'compact' && b.compact)} data-frost="off">
            {board.map((d) => {
              const date = dateOf.get(d.day);
              const fd = film.get(d.day);
              const light = fd?.light;
              const kmBetween = new Map((fd?.moves ?? []).map((m) => [`${m.from}|${m.to}`, m.km]));
              return (
                <section key={d.day} aria-labelledby={`day-${d.day}`} className={cx(b.day, d.over && b.dayOver, dropDay === d.day && b.dayDrop)} data-day={d.day} onDragOver={onDayDragOver} onDragLeave={onDayDragLeave} onDrop={onDayDrop}>
                  <Sky light={light} shootFrom={fd?.shootFrom} wrapAt={fd?.wrapAt} title={`Day ${d.day}`} titleId={`day-${d.day}`} width={230} height={150} compact
                  />
                  <div className={b.dayBody}>
                  {sentDays.has(d.day) && <p className={s.hint}>Call sheet sent · Day {d.day} keeps its number</p>}
                  {board.length > 1 && (
                    <div className={b.dayMove} role="group" aria-label={`Move Day ${d.day}`}>
                      {(() => {
                        const why = (to: number) => sentDays.has(d.day) ? `Day ${d.day} has a sent call sheet` : sentDays.has(to) ? `Day ${to} has a sent call sheet` : undefined;
                        const last = board[board.length - 1].day;
                        const targets = dayTargets(d.day, last, sentDays);
                        return (<>
                          <span className={b.dayGrip} draggable={!busy && !sentDays.has(d.day)} data-cursor="grab" title={sentDays.has(d.day) ? `Day ${d.day} has a sent call sheet` : `Drag Day ${d.day} onto another day`} aria-hidden
                            onDragStart={(ev) => { ev.dataTransfer.setData('application/x-shoot-day', String(d.day)); ev.dataTransfer.effectAllowed = 'move'; setDragDay(d.day); }}
                            onDragEnd={() => { setDragDay(null); setDropDay(null); }}>⋮⋮</span>
                          <Button variant="quiet" size="sm" leftIcon={<ChevronLeft size={12} aria-hidden />} data-move="earlier" disabled={busy || d.day <= 1 || !!why(d.day - 1)} title={d.day > 1 ? why(d.day - 1) ?? `Swap with Day ${d.day - 1}` : undefined}
                            aria-label={`Move Day ${d.day} earlier`} onClick={() => void moveDay(d.day, d.day - 1)}>Earlier</Button>
                          <Button variant="quiet" size="sm" rightIcon={<ChevronRight size={12} aria-hidden />} data-move="later" disabled={busy || d.day >= last || !!why(d.day + 1)} title={d.day < last ? why(d.day + 1) ?? `Swap with Day ${d.day + 1}` : undefined}
                            aria-label={`Move Day ${d.day} later`} onClick={() => void moveDay(d.day, d.day + 1)}>Later</Button>
                          <Select size="sm" aria-label={`Move Day ${d.day} to`} value="" disabled={busy || targets.every((t) => t.blocked)} className={b.dayMoveTo}
                            onChange={(e) => { const to = Number(e.target.value); if (to) void moveDay(d.day, to); }}>
                            <option value="">Move to…</option>
                            {targets.map((t) => <option key={t.day} value={t.day} disabled={!!t.blocked}>Day {t.day}{t.blocked ? ` (${t.blocked})` : ''}</option>)}
                          </Select>
                        </>);
                      })()}
                    </div>
                  )}
                  {(() => {
                    const blocked = insertBlocked(d.day, endDay(), sentDays);
                    return (
                      <Button variant="quiet" size="sm" disabled={busy || !!blocked} title={blocked ?? `Day ${d.day} and the days after it move one later`}
                        aria-label={`Add an empty day before Day ${d.day}`} onClick={() => void insertDayBefore(d.day)}>+ Day before</Button>
                    );
                  })()}
                  <input type="date" className={b.dayDateInput} aria-label={`Day ${d.day} date`} key={`${d.day}:${date ?? ''}`} defaultValue={date ?? ''}
                      onChange={(e) => { if (e.target.value || !e.target.validity.badInput) void setDate(d.day, e.target.value); }} />
                  {fd && (light || fd.notes.length > 0) && (
                    <div className={b.limits} role="group" aria-label={`Day ${d.day} schedule notes`}>
                      {light && <span className="sr-only">Light {light.sunrise} – {light.sunset}, magic hour {light.goldenStarts}, {fd.lightAt?.name} ({light.zone})</span>}
                      {fd.notes.map((n) => (n.kind === 'no-date' || n.kind === 'polar' ? (
                        <div key={n.kind} className={b.quiet}>{lightNoteBrief(n)}</div>
                      ) : n.kind === 'no-place' ? (
                        <Link key={n.kind} href="/studio/prep/locations" className={b.lightLink}>{lightNoteBrief(n)}</Link>
                      ) : (
                        <div key={n.kind} className={b.limit} title={lightNoteText(n)}><AlertTriangle size={12} aria-hidden /> {lightNoteBrief(n)}</div>
                      )))}
                    </div>
                  )}
                  <ProgressBar meter value={d.eighths} max={capacity} label={`Day ${d.day} pages`} valueText={`${pages(d.eighths)} of ${pages(capacity)} pages`} tone={d.over ? 'danger' : 'violet'} />
                  <div className={b.dayStats}>
                    <span className={d.over ? b.over : undefined}>{pages(d.eighths)} of {pages(capacity)} pp{d.over ? ', over' : ''}</span>
                    <span>{d.scenes.length} scene{d.scenes.length === 1 ? '' : 's'}</span>
                    {d.doubtful > 0 && <span style={{ color: 'var(--warn)' }}>⚠ {d.doubtful} review</span>}
                    {costs && d.scenes.some((x) => (costs.byScene.get(x.id)?.elements ?? 0) > 0) && (() => {
                      // Sum from byScene so unscheduled scenes (board day 1, costs day null) are included.
                      const total = d.scenes.reduce((s, x) => s + (costs.byScene.get(x.id)?.total ?? 0), 0);
                      const estimated = d.scenes.reduce((s, x) => s + (costs.byScene.get(x.id)?.estimated ?? 0), 0);
                      const unpriced = d.scenes.reduce((s, x) => s + (costs.byScene.get(x.id)?.unpriced ?? 0), 0);
                      return total > 0 ? <span title={costNote(estimated, unpriced) || undefined}>{money(total)}</span> : null;
                    })()}
                  </div>
                  {d.cast.length > 0 && (
                    <div className={b.castRow} aria-label={`Cast called: ${d.cast.join(', ')}`}>
                      {d.cast.slice(0, 6).map((c) => <span key={c} className={b.castChip}>{c}</span>)}
                      {d.cast.length > 6 && <span className={b.castChip}>+{d.cast.length - 6}</span>}
                    </div>
                  )}
                  <ul className={b.strips} aria-label={`Day ${d.day} scenes`}>
                    {d.scenes.length === 0 && <li className={b.hint} style={{ padding: '10px 2px' }}>No scenes. Drop one here.</li>}
                    {d.scenes.map((sc, i) => {
                      const row = sc as SceneRow;
                      // A black strip marks a company move, as on a paper board.
                      const from = i > 0 ? placeOf(d.scenes[i - 1]) : '';
                      const here = placeOf(sc);
                      const moved = !!from && !!here && from !== here;
                      const km = moved ? kmBetween.get(`${from}|${here}`) : undefined;
                      const kind = stripKind(sc);
                      const e = eighthsOf(sc.est_duration);
                      const status = (STATUS_ORDER as readonly string[]).includes(sc.status ?? '') ? (sc.status as Status) : 'planned';
                      const els = elementCounts.get(sc.id) ?? 0;
                      const sceneCost = costs?.byScene.get(sc.id);
                      const costed = sceneCost && sceneCost.elements > 0 ? sceneCost : null;
                      const cast = castOfScene(sc);
                      return (
                        <React.Fragment key={sc.id}>
                        {moved && <li className={b.moveStrip}><span>Company move</span>{km != null && <em>{km} km</em>}</li>}
                        <PillZone descriptor={{ module: 'studio', title: `${sceneLabel(sc)}. ${sc.heading ?? sc.title}`, fields: [{ label: 'Day', value: `${d.day}` }, { label: 'Status', value: status }, { label: 'Pages', value: pages(e) }], actions: [
                          { id: `open-strip-${sc.id}`, slot: 'open', label: '→ Open scene card', onClick: () => openCard(sc.id) },
                          { id: `mark-strip-${sc.id}`, slot: 'create', label: `Mark ${STATUS_ORDER[(STATUS_ORDER.indexOf(status) + 1) % 3]}`, onClick: () => void cycleStatus(row) },
                          // Both moves are secondary acts ('more'): the next-day move claims 9, the previous-day move fills the first free digit (3, since 1/2 are claimed) — the same keys on every strip.
                          { id: `move-later-strip-${sc.id}`, slot: 'more', label: `Move to Day ${d.day + 1}`, onClick: () => void moveTo(row, d.day + 1, true) },
                          ...(d.day > 1 ? [{ id: `move-earlier-strip-${sc.id}`, slot: 'more' as const, label: `Move to Day ${d.day - 1}`, onClick: () => void moveTo(row, d.day - 1, true) }] : []),
                        ] }}>
                        <li
                          ref={(el) => { if (el) stripRefs.current.set(sc.id, el); else stripRefs.current.delete(sc.id); }}
                          className={cx(b.strip, dragId === sc.id && b.dragging, status === 'wrapped' && b.wrapped, followScene?.sceneId === sc.id && b.stripFollow)}
                          style={{ ['--k' as string]: KIND_COLOR[kind], ['--kt' as string]: readable(KIND_COLOR[kind]), minHeight: density === 'compact' ? undefined : 44 + Math.min(e, 16) * 2 }}
                          data-cursor="grab"
                          draggable
                          tabIndex={0}
                          aria-current={followScene?.sceneId === sc.id ? 'location' : undefined}
                          aria-label={`Scene ${sceneLabel(sc)}, ${sc.heading ?? sc.title}, ${pages(e)} pages${costed ? `, costs ${money(costed.total)}` : ''}, ${status}${sc.doubtful ? ', script read doubtful' : ''}`}
                          aria-describedby="strip-help"
                          onClick={(ev) => {
                            // Selecting a strip attends to its scene (the linked script follows);
                            // its buttons keep their own clicks, and a drag is not a selection.
                            if ((ev.target as HTMLElement).closest('button, a, input, select, textarea, [role="button"]')) return;
                            if (dragIdRef.current || ev.timeStamp - draggedAtRef.current < 300) return;
                            attendScene(row);
                          }}
                          onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', sc.id); ev.dataTransfer.effectAllowed = 'move'; dragIdRef.current = sc.id; setDragId(sc.id); }}
                          onDragEnd={(ev) => { dragIdRef.current = null; draggedAtRef.current = ev.timeStamp; setDragId(null); setDropDay(null); }}
                          onKeyDown={(ev) => {
                            if (!ev.altKey) return;
                            if (ev.key === 'ArrowRight') { ev.preventDefault(); void moveTo(row, d.day + 1, true); }
                            if (ev.key === 'ArrowLeft' && d.day > 1) { ev.preventDefault(); void moveTo(row, d.day - 1, true); }
                          }}
                        >
                          <span className={b.num}>{sceneLabel(sc)}</span>
                          <span className={b.heading}>{sc.heading ?? sc.title}</span>
                          <span className={b.pg}>{pages(e)}</span>
                          <span className={b.meta}>
                            <span className={b.kind}>{STRIP_LABEL[kind]}</span>
                            {sc.doubtful && <span style={{ color: 'var(--on-paper)', fontWeight: 700 }} title="The script read for this scene is doubtful. Review it in the editor (Doubtful reads).">⚠ review read</span>}
                            {cast.length > 0 && <span>{cast.length} cast</span>}
                            {els > 0 && <span>{els} element{els === 1 ? '' : 's'}</span>}
                            {costed && <span title={costNote(costed.estimated, costed.unpriced) || undefined}>{money(costed.total)}</span>}
                          </span>
                          <Button variant="bare" type="button" aria-label={`Open the card for scene ${sceneLabel(sc)}`} title="Open the card" onClick={() => openCard(sc.id)} draggable={false} style={{ display: 'inline-flex', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 4, minWidth: 28, minHeight: 28, alignItems: 'center', justifyContent: 'center' }}>
                            <PanelRightOpen size={14} aria-hidden />
                          </Button>
                          <Button variant="bare" type="button" className={b.statusBtn} aria-label={`Scene ${sceneLabel(sc)} is ${status}, mark ${STATUS_ORDER[(STATUS_ORDER.indexOf(status) + 1) % 3]}`} title={`${status}, click for ${STATUS_ORDER[(STATUS_ORDER.indexOf(status) + 1) % 3]}`} onClick={() => void cycleStatus(row)} draggable={false}>
                            <span className={cx(b.dot, b[`dot_${status}`])} aria-hidden />
                          </Button>
                        </li>
                        </PillZone>
                        </React.Fragment>
                      );
                    })}
                  </ul>
                  </div>
                </section>
              );
            })}
            <section aria-label="A new shoot day" className={cx(b.day, b.dayNew, dropDay === board.length + 1 && b.dayDrop)} data-day={board.length + 1} onDragOver={onDayDragOver} onDragLeave={onDayDragLeave} onDrop={onDayDrop}>
              <div className={b.dayName} style={{ fontSize: '1.1rem' }}>Day {board.length + 1}</div>
              <p className={b.hint} style={{ margin: 0 }}>Drop a scene here to add a shoot day.</p>
            </section>
          </div>
          </WideView>
          <div className={b.legend} aria-label="Strip colours">
            {(Object.keys(KIND_COLOR) as StripKind[]).map((k) => (
              <span key={k} className={b.legendItem}><span className={b.swatch} style={{ background: KIND_COLOR[k] }} aria-hidden />{STRIP_LABEL[k]}</span>
            ))}
          </div>
        </>
      ) : (
        <DoodTable board={board} dood={dood} rehearsals={rehearsals} />
      )}
    </div>
  );
}
