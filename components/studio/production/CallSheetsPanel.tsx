'use client';

import { lazyPanel } from '@/components/ui/lazyPanel';
import { useMemo, useState } from 'react';
import { useArriveAtAnchor } from '@/lib/hooks/useArriveAtAnchor';
import Link from 'next/link';
import { Check, Download, ExternalLink, Printer, Send } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Button } from '@/components/ui/Button';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { useCanShape } from '@/lib/brief';
import { dayConflicts, describeRange, useProjectAvailability } from '@/lib/availability';
import { placeResolver } from '@/lib/film/places';
import {
  EMERGENCY_FIELDS, callTextBody, findCall, issueState, issuedCallFor, locationKey, smsHref, studio, toSnapshot, useCallSheetAcks, useCastings, useCallSheets, useCallSheetCalls, useProjectLocations, useSetLog, useShootDays,
  type CallSheet, type CallSheetAck, type CallSheetCall, type CallSheetPatch, type CallTarget, type IssueState, type SceneRow, issueTally,
} from '@/lib/studio';
import { castSeedTargets, followGeneralCall } from '@/lib/studio/call-sheet';
import { dayClock, type DayClock } from '@/lib/studio/onset';
import { lightLine, lightNoteText, type FilmDay } from '@/lib/film/days';
import { lightNoteBrief } from '@/lib/film/sky';
import { buildSides } from '@/lib/film/sides';
import { lookChangeText, lookChanges, lookChangesOnDay } from '@/lib/film/continuity';
import { useCharacters, useSceneStates } from '@/lib/studio';
import { sidesHtml } from '@/lib/film/sides-print';
import { callSheetDoc } from '@/lib/studio/call-sheet-print';
import { printDocument, printHtmlString } from '@/lib/print/print';
import { downloadCsv } from '@/lib/print/download';
import { stripKind, unsplitCallSheetNote, type StripKind } from '@/lib/studio/stripboard';
import { Sky } from '@/components/film/Sky';
import { Stamp } from '@/components/film/Stamp';
import { MeetLinkButton } from '@/components/google/MeetLinkButton';
import { Paper, PaperHead } from '@/components/film/Paper';
import { TimeBox, TimeBoxes } from '@/components/film/TimeBox';
import { deviceZone, filmDays } from '@/lib/film/studio';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import c from './callsheet.module.css';

import { sceneLabel } from '@/lib/studio/scene-label';
import { Section, StatStrip } from '../blocks';
import { ProductionRulesSection } from './ProductionRulesSection';
import { CastingCallLinks, useOpenCastingCalls } from './LinkedRecords';

// The nearest hospital and police offer loads on its own: it only matters once a day's location has a pin.
import { effectiveRules, hoursText, mealDueBy, mealPenalty, penaltyTiersText, secondMealPenalty, stampTime, turnaroundCheck } from '@/lib/industry/rules';
import type { ProjectSettings } from '@/lib/types/settings';
import { dayByNumber, scenesOnShootDay, sheetOfDay, type DayRef } from '@/lib/film/on-day';
const NearestHelp = lazyPanel(() => import('./NearestHelp').then((m) => m.NearestHelp));

type CrewMember = { user_id: string; role: string; username?: string };

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');

function dayFacts(scenes: SceneRow[], day: DayRef, castOf: (sc: SceneRow) => string[], castIdsOf: (sc: SceneRow) => string[], placeOf: (sc: SceneRow) => string, doubtfulOrdinals?: Set<number>) {
  const dayScenes = scenesOnShootDay(scenes, day, 1).sort((a, b) => a.scene_number - b.scene_number);
  const locations = Array.from(new Set(dayScenes.map(placeOf).filter(Boolean)));
  // The day's cast as entries keyed by character id (the name rides along as the label): two characters
  // who share a name stay two entries, and a call saved for one can never be read as the other's.
  const castEntries: Array<{ id: string; name: string }> = [];
  const seen = new Set<string>();
  for (const sc of dayScenes) {
    const names = castOf(sc);
    const ids = castIdsOf(sc);
    names.forEach((name, i) => {
      const id = ids[i] ?? '';
      const key = id || name;
      if (seen.has(key)) return;
      seen.add(key);
      castEntries.push({ id, name });
    });
  }
  const eighths = dayScenes.reduce((t, sc) => { const m = String(sc.est_duration || '').match(/(\d+)\/8/); return t + (m ? Number(m[1]) : 0); }, 0);
  const doubtful = doubtfulOrdinals ? dayScenes.filter((sc) => sc.ordinal != null && doubtfulOrdinals.has(sc.ordinal)).length : 0;
  return { dayScenes, locations, castEntries, pages: eighths ? (eighths / 8).toFixed(1) : null, doubtful };
}

/**
 * Call sheets per shoot day. Scenes, locations and cast come from the
 * schedule; date, call times, address, weather, notes and each person's call
 * are saved (call_sheets / call_sheet_calls) and shared live with the crew.
 */
export function CallSheetsPanel({ scenes, crew }: { scenes: SceneRow[]; crew: CrewMember[] }) {
  const { project, sceneLines, castOf, castIdsOf, doubtfulSceneOrdinals } = useStudio();
  const { toast } = useToast();
  const castings = useCastings(project.id);
  const sheets = useCallSheets(project.id);
  const calls = useCallSheetCalls(project.id);
  const acks = useCallSheetAcks(project.id);
  const locations = useProjectLocations(project.id);
  const shootDays = useShootDays(project.id);
  // The crew's lunch and wrap stamps from On set: what the meal penalty is measured from.
  const log = useSetLog(project.id);
  // Each day's light, from where it shoots and its date (the film graph).
  const film = useMemo(
    () => new Map(filmDays({ scenes, days: shootDays.rows, places: locations.rows, sheets: sheets.rows, viewerZone: deviceZone() }).map((d) => [d.number, d])),
    [scenes, shootDays.rows, locations.rows, sheets.rows],
  );
  const placeOf = useMemo(() => placeResolver(locations.rows), [locations.rows]);
  const addressOf = useMemo(() => new Map(locations.rows.filter((l) => l.address).map((l) => [locationKey(l.name), l.address as string])), [locations.rows]);
  const [openDay, setOpenDay] = useState<number | null>(null);
  // The emergency details a new sheet starts with: the production types them once, and a new day copies the latest sheet's
  // (the sheet at the same address first, since the hospital belongs to the place).
  const safetyDefaults = (address: string | null | undefined): CallSheetPatch => {
    const filled = sheets.rows.filter((x) => EMERGENCY_FIELDS.some((k) => x[k])).sort((a, b) => b.shoot_day - a.shoot_day);
    const from = filled.find((x) => address && x.location_address === address) ?? filled[0];
    return from ? Object.fromEntries(EMERGENCY_FIELDS.filter((k) => from[k]).map((k) => [k, from[k]])) as CallSheetPatch : {};
  };
  const days = useMemo(() => Array.from(new Set(scenes.map((sc) => sc.shoot_day ?? 1))).sort((a, b) => a - b), [scenes]);
  const sheetFor = (day: number) => sheetOfDay(sheets.rows, dayByNumber(shootDays.rows, day));
  /** The latest earlier day that has a date and a wrap time, which the turnaround rule measures from. */
  const previousSheet = (day: number) => sheets.rows.filter((x) => x.shoot_day < day && x.shoot_date && x.estimated_wrap).sort((a, b) => b.shoot_day - a.shoot_day)[0];
  // Who's away on a dated day — seen by those who plan the production.
  const { isOwner, userId: me } = useStudio();
  const canShape = useCanShape(project.id, isOwner);
  const away = useProjectAvailability(project.id, canShape);
  const conflicts = useMemo(() => dayConflicts(sheets.rows, away), [sheets.rows, away]);
  const nameOf = (userId: string) => (userId === me ? 'You' : crew.find((m) => m.user_id === userId)?.username || 'The owner');

  // Continuity: a look that changes inside one story day, where one of its scenes is shot on that day (wardrobe and make-up read this).
  const sceneStates = useSceneStates(project.id);
  const people = useCharacters(project.id);
  const looksFor = (day: number): string[] => {
    const nameOf = new Map(people.rows.map((p) => [p.id, p.name]));
    const dayRows = scenesOnShootDay(scenes, dayByNumber(shootDays.rows, day), 1);
    return lookChangesOnDay(lookChanges(scenes, sceneStates.rows), dayRows).map((ch) => lookChangeText(nameOf.get(ch.character_id) ?? 'A character', ch));
  };

  // The call sheet keeps its local Print / PDF + CSV pair (MIX design): printing the day is part of the day.
  const docFor = (day: number) => {
    const d = dayFacts(scenes, dayByNumber(shootDays.rows, day), castOf, castIdsOf, placeOf, doubtfulSceneOrdinals);
    const sheet = sheetFor(day);
    const mine = calls.rows.filter((c) => c.call_sheet_id === sheet?.id);
    const callOf = (t: CallTarget) => findCall(mine, t);
    return callSheetDoc({
      project: project.title,
      accent: project.accent_color, logo: project.logo_url,
      day,
      date: sheet?.shoot_date ? new Date(sheet.shoot_date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : null,
      generalCall: hhmm(sheet?.general_call), shootingCall: hhmm(sheet?.shooting_call), wrap: hhmm(sheet?.estimated_wrap),
      location: sheet?.location_address ?? null, weather: sheet?.weather ?? null, light: lightLine(film.get(day)?.light) ?? '',
      planNotes: [...(film.get(day)?.notes ?? []).filter((n) => n.kind !== 'no-date' && n.kind !== 'no-place').map((n) => lightNoteText(n)), ...looksFor(day).map((l) => `Look change: ${l}`)],
      notes: sheet?.notes ?? null,
      pickup: sheet?.pickup ?? false,
      emergency: sheet ? { hospitalName: sheet.hospital_name, hospitalAddress: sheet.hospital_address, hospitalPhone: sheet.hospital_phone, policePhone: sheet.police_phone, medic: sheet.medic } : undefined,
      scenes: d.dayScenes.map((sc) => ({ number: sceneLabel(sc), heading: sc.heading ?? sc.title ?? '' })),
      pages: d.pages, locations: d.locations,
      cast: d.castEntries.map(({ id, name }) => { const c = callOf({ character_id: id, character_name: name }); return { name, call: hhmm(c?.call_time), remarks: c?.remarks ?? null }; }),
      crew: crew.map((m) => { const c = callOf({ crew_user_id: m.user_id }); return { name: m.username || 'Crew', role: m.role, call: hhmm(c?.call_time), remarks: c?.remarks ?? null }; }),
      generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    });
  };
  const print = (day: number) => { if (!printDocument(docFor(day))) toast('Could not open the print dialog.', 'error'); };
  const csv = (day: number) => { if (!downloadCsv(docFor(day))) toast('Could not save the file.', 'error'); };

  // Each called actor's pages for the day, from the script's saved text.
  const printSides = (day: number) => {
    const d = dayFacts(scenes, dayByNumber(shootDays.rows, day), castOf, castIdsOf, placeOf, doubtfulSceneOrdinals);
    const sheet = sheetFor(day);
    const mine = calls.rows.filter((x) => x.call_sheet_id === sheet?.id);
    const sides = buildSides(
      d.dayScenes.map((sc) => ({ heading: sc.heading ?? sc.title ?? '', sceneNumber: sceneLabel(sc), lines: sceneLines.get(sc.id) ?? [] })),
      d.castEntries.map(({ id, name }) => ({
        character: name,
        actor: crew.find((m) => m.user_id === castings.rows.find((k) => k.character_id === id)?.crew_user_id)?.username ?? null,
        call: hhmm(findCall(mine, { character_id: id, character_name: name })?.call_time) || null,
      })),
    );
    if (!sides.length) { toast('No one called that day has lines in the script yet.', 'info'); return; }
    const ok = printHtmlString(sidesHtml(sides, { title: project.title, day, date: sheet?.shoot_date ? new Date(sheet.shoot_date + 'T00:00').toDateString() : null, autoprint: false }));
    if (!ok) toast('Could not open the print dialog.', 'error');
  };

  const tally = issueTally(days.map((day) => {
    const sh = sheetFor(day);
    return issueState(sh, calls.rows.filter((x) => x.call_sheet_id === sh?.id));
  }));

  // "Issue the first call sheet" opens the schedule on the sheets, below a stripboard that can be long.
  useArriveAtAnchor('call-sheets', sheets.status !== 'loading');

  return (
    <div id="call-sheets" className={s.panel} style={{ scrollMarginTop: 72 }}>
      <Section id="call-sheets" title="Call sheets">
      <StatStrip items={[
        { value: days.length, label: days.length === 1 ? 'Shoot day' : 'Shoot days' },
        { value: tally.issued, label: 'Issued' },
        { value: tally.draft, label: 'Draft' },
        tally.changed > 0 && { value: tally.changed, label: 'Changed' },
      ]} />
      {unsplitCallSheetNote(scenes) && <div className={s.hint} data-testid="unsplit-note">{unsplitCallSheetNote(scenes)}</div>}
      {(sheets.status === 'error' || calls.status === 'error' || log.status === 'error') && <div className={s.hint} style={{ color: 'var(--danger)' }}>{sheets.error || calls.error || log.error}</div>}
      <div className={c.list}>
        {days.map((day) => {
          const d = dayFacts(scenes, dayByNumber(shootDays.rows, day), castOf, castIdsOf, placeOf, doubtfulSceneOrdinals);
          const sheet = sheetFor(day);
          const open = openDay === day;
          const dayCalls = calls.rows.filter((x) => x.call_sheet_id === sheet?.id);
          const state = issueState(sheet, dayCalls);
          const clash = conflicts.get(day) ?? [];
          return (
            <div key={day} className={c.card}>
              {open ? (
                <DayEditor
                  looksToday={looksFor(day)}
                  clock={dayClock(log.rows.filter((r) => r.call_sheet_id === sheet?.id))}
                  day={day} sheet={sheet} previous={previousSheet(day)} facts={d} crew={crew} state={state} film={film.get(day)}
                  addresses={d.locations.map((name) => ({ name, address: addressOf.get(locationKey(name)) })).filter((x): x is { name: string; address: string } => !!x.address)}
                  acks={acks.rows.filter((a) => a.call_sheet_id === sheet?.id)}
                  onIssued={(row) => sheets.upsertLocal(row)}
                  calls={dayCalls}
                  // A save that was already in flight when the sheet was issued comes back with the pre-issue row: it must not put an issued sheet back to Draft.
                  onSheet={(row) => { const cur = sheets.rows.find((r) => r.id === row.id); if (cur && (cur.version ?? 0) > (row.version ?? 0)) return; sheets.upsertLocal(row); }}
                  onCall={(row, removedId) => { if (row) calls.upsertLocal(row); else if (removedId) calls.removeLocal(removedId); }}
                  defaults={safetyDefaults}
                  onPrint={() => print(day)}
                  onCsv={() => csv(day)}
                  onPrintSides={() => printSides(day)}
                  onClose={() => setOpenDay(null)}
                />
              ) : (
                <Button variant="bare" type="button" className={c.row} onClick={() => setOpenDay(day)} aria-expanded={false}>
                  <span className={c.rowDay}>Day {day}</span>
                  <span className={c.rowWhen}>{sheet?.shoot_date ? new Date(sheet.shoot_date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'No date'}</span>
                  <span className={c.rowMeta}>{d.dayScenes.length} {d.dayScenes.length === 1 ? 'scene' : 'scenes'}{d.pages ? ` · ${d.pages} pg` : ''}{d.doubtful > 0 ? ` · ${d.doubtful} doubtful` : ''}</span>
                  <Stamp tone={state.status === 'issued' ? 'ok' : state.status === 'changed' ? 'limit' : 'quiet'}>
                    {state.status === 'draft' ? 'Draft' : state.status === 'issued' ? `Issued v${state.version}` : 'Changed'}
                  </Stamp>
                </Button>
              )}
              {clash.length > 0 && (
                <p className={c.away} role="note">
                  Away that day: {clash.map((a) => `${nameOf(a.user_id)} (${describeRange(a.starts_on, a.ends_on)})`).join(', ')}
                </p>
              )}
            </div>
          );
        })}
      </div>
      </Section>
    </div>
  );
}

/**
 * Issuing: a draft goes out as v1, later changes as revisions (v2…). Everyone
 * on the production is told their own call (and on a revision what changed),
 * and confirms from the crew view; this shows who has.
 */
function IssueBar({ sheet, state, crew, acks, onIssued }: {
  sheet: CallSheet | undefined; state: IssueState; crew: CrewMember[]; acks: CallSheetAck[]; onIssued: (row: CallSheet) => void;
}) {
  const { project, isOwner } = useStudio();
  const canIssue = useCanShape(project.id, isOwner);
  const { toast } = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const issue = async () => {
    if (!sheet) return;
    setBusy(true);
    try {
      const row = await studio.issueCallSheet(sheet.id, note);
      onIssued(row);
      setNote('');
      toast(row.version > 1 ? `Revision v${row.version} sent to the crew` : 'Call sheet sent to the crew', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not issue the call sheet', 'error');
    } finally {
      setBusy(false);
    }
  };

  const version = state.status === 'draft' ? 0 : state.version;
  const ackOf = (userId: string) => acks.find((a) => a.user_id === userId);
  const confirmed = crew.filter((m) => ackOf(m.user_id)?.version === version);
  const needsIssue = state.status !== 'issued';
  const dated = !!sheet?.shoot_date;

  return (
    <div className={c.issue}>
      {state.status === 'changed' && <p className={c.status} role="status">Changed since v{state.version} · {state.changes.join(', ') || 'details'}</p>}
      {state.status === 'issued' && sheet?.issued_at && (
        <p className={c.status}>{new Date(sheet.issued_at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
      )}
      {canIssue && needsIssue && (
        <div className={c.issueRow}>
          <input placeholder="Note to the crew" aria-label="Note to the crew" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          <Button type="button" variant="primary" size="sm" className={c.solid} leftIcon={<Send size={12} aria-hidden />} onClick={() => void issue()} disabled={busy || !dated || !sheet} title={dated ? undefined : 'Set the date first'}>
            {busy ? 'Sending…' : state.status === 'draft' ? 'Send to crew' : `Send revision v${version + 1}`}
          </Button>
        </div>
      )}
      {canIssue && needsIssue && !dated && <p className={c.status}>Set the date first.</p>}
      {version > 0 && crew.length > 0 && (
        <p className={c.seen}>
          <b>Confirmed v{version}: {confirmed.length} of {crew.length}</b>
          {' · '}
          {crew.map((m, i) => {
            const a = ackOf(m.user_id);
            const current = a?.version === version;
            return (
              <span key={m.user_id}>
                {i > 0 && ', '}
                <span style={{ color: current ? 'var(--on-paper)' : undefined, fontWeight: current ? 700 : undefined }}>
                  {current && <Check size={12} aria-hidden style={{ verticalAlign: -1, marginRight: 2 }} />}
                  {m.username || 'Crew'}{a && !current ? ` (saw v${a.version})` : ''}
                </span>
                {current && <span className="sr-only"> (confirmed)</span>}
              </span>
            );
          })}
        </p>
      )}
    </div>
  );
}

const STRIP_COLOR: Record<StripKind, string> = {
  'int-day': 'var(--strip-int-day)', 'ext-day': 'var(--strip-ext-day)', 'int-night': 'var(--strip-int-night)', 'ext-night': 'var(--strip-ext-night)',
};

function DayEditor({ defaults, day, looksToday, clock, sheet, previous, facts, crew, calls, state, acks, addresses, film, onIssued, onSheet, onCall, onPrint, onCsv, onPrintSides, onClose }: {
  /** The emergency details a brand-new sheet copies (from the latest sheet), given the address it starts with. */
  defaults: (address: string | null | undefined) => CallSheetPatch;
  /** The day as the film graph has it: its light and what in the plan fights it. */
  film: FilmDay | undefined;
  /** Look changes the day touches (Continuity), worded for the sheet. */
  looksToday: string[];
  /** The day's clock as stamped on set. */
  clock: DayClock;
  /** The nearest earlier shoot day's sheet, for the turnaround rule (Industry rules, BACKLOG 3.79). */
  previous: CallSheet | undefined;
  day: number; sheet: CallSheet | undefined; facts: ReturnType<typeof dayFacts>; crew: CrewMember[]; calls: CallSheetCall[];
  /** The day's locations that have an address on record (Production › Locations). */
  addresses: { name: string; address: string }[];
  state: IssueState; acks: CallSheetAck[]; onIssued: (row: CallSheet) => void;
  onSheet: (row: CallSheet) => void; onCall: (row: CallSheetCall | null, removedId?: string) => void; onPrint: () => void; onCsv: () => void; onPrintSides: () => void; onClose: () => void;
}) {
  const { project, openCard, doubtfulSceneOrdinals } = useStudio();
  const rules = effectiveRules((project.settings as ProjectSettings | null)?.industry_rules);
  const { toast } = useToast();
  // A role on the day that is still being cast shows its open casting call (`jobs.character_id`), on screen, not on paper.
  const castingCalls = useOpenCastingCalls(project.id);

  const saveSheet = async (patch: CallSheetPatch): Promise<CallSheet | null> => {
    // The first save creates the sheet: it starts with the production's emergency details, unless this save sets them.
    const first = sheet ? patch : { ...defaults(patch.location_address), ...patch };
    try { const row = await studio.saveCallSheet(project.id, day, first); onSheet(row); return row; }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save the call sheet', 'error'); return null; }
  };

  const autoFill = async () => {
    if (sheet) return;
    const patch: CallSheetPatch = {};
    if (facts.locations.length === 1) patch.location_address = facts.locations[0];
    if (facts.dayScenes.length) patch.notes = facts.dayScenes.map((sc) => `${sceneLabel(sc)}. ${sc.heading ?? sc.title ?? ''}`).join('\n');
    // The general call of the day before, when there is one, is the starting point; people change it by hand.
    if (previous?.general_call) patch.general_call = previous.general_call;
    const row = await saveSheet(patch);
    if (!row) return;
    // Each speaking cast member starts on the general call (the owner's rule, 2026-12-25); an edit to their row changes only theirs.
    let seeded = 0;
    if (row.general_call) {
      for (const target of castSeedTargets(facts.castEntries, row.general_call, () => false)) {
        try { onCall(await studio.saveCall(row, target, undefined, { call_time: row.general_call, remarks: null }), undefined); seeded++; }
        catch (e) { toast(e instanceof Error ? e.message : 'Could not seed a cast call', 'error'); break; }
      }
    }
    toast(seeded ? `Call sheet seeded from the schedule, with ${seeded} cast on the general call` : 'Call sheet seeded from the schedule', 'success');
  };

  const field = (key: keyof CallSheetPatch, value: string) => {
    const current = (sheet?.[key] ?? '') as string;
    const next = value.trim() || null;
    if ((key.endsWith('call') || key === 'estimated_wrap' ? hhmm(current) : current) === (next ?? '')) return;
    const before = sheet;
    const origin = undoOrigin();
    void saveSheet({ [key]: next } as CallSheetPatch).then((row) => {
      // Only an edit to a sheet that already existed can be taken back: the first save creates the sheet, and undoing that would
      // delete a sheet (and any calls on it), which is not what Ctrl/⌘ Z on one field should do.
      if (!row || !before) return;
      // Cast on the general call follow it when it moves; a call set earlier for one person stays theirs (owner, 2026-12-26).
      if (key === 'general_call') void moveFollowers(row, before.general_call, row.general_call);
      pushUndo(`Changed the call sheet's ${key.replace(/_/g, ' ')}`, async () => { onSheet(await studio.revertSheetField(before, row, key)); }, origin, undefined, async () => { onSheet(await studio.revertSheetField(row, before, key)); });
    });
  };
  const commitTime = (key: 'general_call' | 'shooting_call' | 'estimated_wrap') => (next: string) => field(key, next);
  const moveFollowers = async (row: CallSheet, before: string | null, after: string | null) => {
    const followers = followGeneralCall(calls.filter((x) => x.call_sheet_id === row.id), before, after);
    for (const x of followers) {
      try { onCall(await studio.saveCall(row, { character_id: x.character_id!, character_name: x.character_name ?? '' }, x, { call_time: after, remarks: x.remarks }), x.id); }
      catch (e) { toast(e instanceof Error ? e.message : 'Could not move a cast call with the general call', 'error'); return; }
    }
    if (followers.length) toast(`${followers.length} cast call${followers.length === 1 ? '' : 's'} moved with the general call`, 'success');
  };

  const saveCall = async (target: CallTarget, fields: { call_time: string | null; remarks: string | null; role_label?: string | null }) => {
    const existing = findCall(calls, target);
    const origin = undoOrigin(); // before the first await: creating the sheet below is slow, and the person may have moved on
    const sh = sheet ?? await saveSheet({});
    if (!sh) return;
    try {
      const saved = await studio.saveCall(sh, target, existing, fields);
      onCall(saved, existing?.id);
      // A cleared call goes back as the same row; a changed one goes back to what it was, unless it has changed since.
      if (existing && !saved) {
        pushUndo('Cleared a call', async () => { onCall(await studio.restoreCall(existing)); }, origin, undefined, async () => { await studio.removeCallIf(existing); onCall(null, existing.id); });
      } else if (existing && saved) {
        pushUndo('Changed a call', async () => { onCall(await studio.revertCall(existing, saved)); }, origin, undefined, async () => { onCall(await studio.revertCall(saved, existing)); });
      } else if (saved) {
        pushUndo('Added a call', async () => { await studio.removeCallIf(saved); onCall(null, saved.id); }, origin, undefined, async () => { onCall(await studio.restoreCall(saved)); });
      }
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save the call', 'error'); }
  };

  // Render helpers (plain functions, not components, so inputs keep focus across re-renders).
  const textField = (k: keyof CallSheetPatch, label: string, type = 'text', multiline = false, placeholder?: string) => {
    const raw = (sheet?.[k] ?? '') as string;
    const value = type === 'time' ? hhmm(raw) : raw;
    return (
      <label className={c.field} key={k}>
        <span>{label}</span>
        {multiline
          ? <textarea rows={2} defaultValue={value} key={`${k}:${value}`} placeholder={placeholder} onBlur={(e) => field(k, e.target.value)} maxLength={5000} />
          : <input type={type} defaultValue={value} key={`${k}:${value}`} placeholder={placeholder} onBlur={(e) => field(k, e.target.value)} maxLength={500} />}
      </label>
    );
  };

  // "Text it": the person's call as it was issued, with the link to the crew's call page, in the phone's own messaging app.
  const issuedSnap = sheet?.version ? toSnapshot(sheet.issued) : null;
  const textBody = (target: CallTarget, as: string | null) => {
    if (!sheet || !issuedSnap) return null;
    const entry = issuedCallFor(issuedSnap, target);
    return callTextBody({
      project: project.title, day,
      date: issuedSnap.shoot_date ? new Date(issuedSnap.shoot_date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : null,
      call: hhmm(entry?.call_time) || hhmm(issuedSnap.general_call), as: entry?.call_time ? as : null, location: issuedSnap.location_address,
      url: `${window.location.origin}/call/${sheet.id}`,
    });
  };

  const callRow = (key: string, target: CallTarget, name: string, role?: string) => {
    const x = findCall(calls, target);
    const time = hhmm(x?.call_time);
    const remarks = x?.remarks ?? '';
    return (
      <div className={c.call} key={key}>
        <b>{name}{role ? <small> · {role}</small> : null}</b>
        <input
          type="time" aria-label={`Call time for ${name}`} defaultValue={time} key={`t:${x?.id}:${time}`}
          onBlur={(e) => { if (e.target.value !== time) void saveCall(target, { call_time: e.target.value || null, remarks: remarks || null }); }}
        />
        <input
          placeholder="Remarks" aria-label={`Remarks for ${name}`} defaultValue={remarks} key={`r:${x?.id}:${remarks}`} maxLength={1000}
          onBlur={(e) => { const v = e.target.value.trim(); if (v !== remarks) void saveCall(target, { call_time: time || null, remarks: v || null }); }}
        />
        {'character_id' in target && castingCalls.byCharacter.has(target.character_id) && (
          <span className={c.textIt} data-no-print>
            <CastingCallLinks name={name} calls={castingCalls.byCharacter.get(target.character_id)} className={c.quiet} />
          </span>
        )}
        {(() => {
          const body = textBody(target, 'character_id' in target ? target.character_name : null);
          if (!body) return null;
          return (
            <span className={c.textIt}>
              {/* A computer has no messaging app to open: the message is copied instead. */}
              <a href={smsHref(body)} aria-label={`Text ${name} their call`} className={c.ghost} onClick={() => { if (!navigator.maxTouchPoints) void navigator.clipboard?.writeText(body).then(() => toast('Message copied', 'success'), () => toast('Could not copy the message', 'error')); }}>Text it</a>
            </span>
          );
        })()}
      </div>
    );
  };

  const wrap = hhmm(sheet?.estimated_wrap);
  const late = !!film?.notes.some((n) => n.kind === 'wrap-after-light');
  const lightNotes = film?.notes ?? [];
  // Industry rules as data: rest since the last wrap, and when the first meal is due.
  const rest = previous ? turnaroundCheck(
    { date: previous.shoot_date, call: previous.general_call, wrap: previous.estimated_wrap },
    { date: sheet?.shoot_date, call: sheet?.general_call, wrap: null },
    rules.turnaroundHours,
  ) : null;
  const mealBy = mealDueBy(sheet?.general_call, rules.mealAfterHours);
  // Measured from the Lunch stamp; with none, from the Wrap stamp (and worded as conditional). Never from the planned wrap.
  const mealEnd = stampTime(sheet?.shoot_date, sheet?.general_call, clock.lunch ?? clock.wrap);
  const penalty = mealPenalty(sheet?.general_call, mealEnd, rules);
  // The second meal: due a set time after the crew is back from the first (the Back stamp), checked against the Wrap stamp,
  // since the set log has no second-meal stamp (so the note is worded as conditional).
  const backAt = stampTime(sheet?.shoot_date, sheet?.general_call, clock.back);
  const secondBy = backAt ? mealDueBy(backAt, rules.secondMealAfterHours) : null;
  const wrapAt = stampTime(sheet?.shoot_date, sheet?.general_call, clock.wrap);
  const second = secondMealPenalty(backAt, wrapAt, rules);
  const penaltyText = (p: NonNullable<typeof penalty>) => `${p.minutesLate} min late: ${p.units} ${p.units === 1 ? 'unit' : 'units'}, $${p.amountPerPerson} per person at a default ${penaltyTiersText(p.basis)} per started ${p.basis.periodMinutes} min (not a union's terms).`;
  const stamp = state.status === 'draft' ? <Stamp onSky role="status">Draft</Stamp>
    : state.status === 'issued' ? <Stamp onSky tone="ok" role="status">Issued v{state.version}</Stamp>
    : <Stamp onSky>Changed</Stamp>;
  const dateText = sheet?.shoot_date ? new Date(sheet.shoot_date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'No date yet';

  return (
    <div>
      <Sky light={film?.light} shootFrom={hhmm(sheet?.shooting_call) || null} wrapAt={wrap || null} title={`Day ${day}`} subtitle={dateText} aside={stamp} />
      <Paper underSky>
        <div className={c.toolbar}>
          {state.status !== 'draft' && sheet && <Link href={`/call/${sheet.id}`} className={c.ghost}><ExternalLink size={12} aria-hidden /> Crew view</Link>}
          <Button variant="ghost" size="sm" className={c.ghost} onClick={onPrint} aria-label="Print / PDF: the call sheet" leftIcon={<Printer size={12} aria-hidden />}>Print / PDF</Button>
          <Button variant="ghost" size="sm" className={c.ghost} onClick={onCsv} aria-label="CSV: the call sheet"><Download aria-hidden /> CSV</Button>
          <Button variant="ghost" size="sm" className={c.ghost} onClick={onPrintSides} leftIcon={<Printer size={12} aria-hidden />}>Sides</Button>
          <Button variant="ghost" size="sm" className={c.ghost} onClick={onClose} aria-expanded>Close</Button>
        </div>

        {!sheet && facts.dayScenes.length > 0 && (
          <Button type="button" variant="quiet" size="sm" onClick={() => void autoFill()} style={{ marginBottom: 8 }}>
            Seed from schedule
          </Button>
        )}

        <TimeBoxes>
          <TimeBox label="Call" name="General call" value={hhmm(sheet?.general_call)} onCommit={commitTime('general_call')} />
          <TimeBox label="Shoot" name="Shooting call" value={hhmm(sheet?.shooting_call)} onCommit={commitTime('shooting_call')} />
          <TimeBox label="Wrap" name="Est. wrap" value={wrap} late={late} onCommit={commitTime('estimated_wrap')} />
        </TimeBoxes>

        <div role="group" aria-label={`Day ${day} light`} className={c.limits}>
          {lightLine(film?.light) && <span className="sr-only">{lightLine(film?.light)} · {film?.lightAt?.name}</span>}
          {lightNotes.map((n) => (n.kind === 'no-date' || n.kind === 'no-place' || n.kind === 'polar'
            ? <p key={n.kind} className={c.quiet} title={lightNoteText(n)}>{n.kind === 'no-place'
              ? <Link href="/studio/prep/locations">{lightNoteBrief(n)}</Link> : lightNoteBrief(n)}</p>
            : <p key={n.kind} className={c.limit} title={lightNoteText(n)}>{lightNoteBrief(n)}</p>))}
        </div>

        {(rest || mealBy || secondBy) && (
          <div role="group" aria-label={`Day ${day} rules`} className={c.limits}>
            {rest && (rest.short
              ? <p className={c.limit} data-testid="turnaround-note">Only {hoursText(rest.hours)} of rest since the Day {previous?.shoot_day} wrap; the turnaround rule is {rest.required} h.</p>
              : <p className={c.quiet} data-testid="turnaround-note">{hoursText(rest.hours)} of rest since the Day {previous?.shoot_day} wrap (rule: {rest.required} h).</p>)}
            {mealBy && <p className={c.quiet} data-testid="meal-note">First meal due by {mealBy}, {rules.mealAfterHours} h after call.</p>}
            {!!penalty?.units && <p className={c.limit} data-testid="meal-penalty-note">
              {clock.lunch ? `Meal penalty: lunch logged at ${mealEnd}` : `No lunch logged by the ${mealEnd} wrap. If no meal was served, meal penalty`}
              {`, ${penaltyText(penalty)}`}
            </p>}
            {secondBy && <p className={c.quiet} data-testid="second-meal-note">Second meal due by {secondBy}, {rules.secondMealAfterHours} h after the crew was back from lunch at {backAt}.</p>}
            {!!second?.units && <p className={c.limit} data-testid="second-meal-penalty-note">
              {`No second meal logged by the ${wrapAt} wrap. If none was served, meal penalty, ${penaltyText(second)}`}
            </p>}
          </div>
        )}

        <ProductionRulesSection />

        <IssueBar sheet={sheet} state={state} crew={crew} acks={acks} onIssued={onIssued} />

        <div className={c.pair}>
          {textField('shoot_date', 'Date', 'date')}
          {textField('location_address', 'Location address')}
        </div>
        {addresses.filter((a) => a.address !== sheet?.location_address).map((a) => (
          <div key={a.name} className={c.suggest}>
            <span>{a.name} is at {a.address}</span>
            <Button variant="quiet" size="sm" className={c.ghost} onClick={() => void saveSheet({ location_address: a.address })}>Use this address</Button>
          </div>
        ))}
        {textField('weather', 'Weather')}
        <DiscSwitch compact label={`Day ${day} is a pickup day`} text="Pickup day" on={sheet?.pickup ?? false} onChange={(next) => void saveSheet({ pickup: next })} />
        <PaperHead>Emergency</PaperHead>
        <div className={c.pair}>
          {textField('hospital_name', 'Nearest hospital')}{textField('hospital_phone', 'Hospital phone', 'tel')}
          {textField('hospital_address', 'Hospital address')}{textField('police_phone', 'Police')}
          {textField('medic', 'Set medic')}
        </div>
        {film?.lightAt?.latitude != null && film.lightAt.longitude != null && (
          <NearestHelp place={film.lightAt.name} latitude={film.lightAt.latitude} longitude={film.lightAt.longitude}
            onUse={(patch) => { for (const [k, v] of Object.entries(patch)) field(k as keyof CallSheetPatch, v); }} />
        )}
        {textField('notes', 'Notes', 'text', true, 'Parking, safety, catering')}
        <div className={c.pair} data-no-print>
          <MeetLinkButton label="Add a Meet link to the notes" onLink={(link) => field('notes', [sheet?.notes, `Meet: ${link}`].filter(Boolean).join('\n'))} />
        </div>

        <PaperHead aside={facts.pages ? `${facts.pages} pg` : undefined}>Scenes</PaperHead>
        {facts.dayScenes.length === 0 && <p className={c.none}>Nothing scheduled this day.</p>}
        {facts.dayScenes.map((sc) => (
          <div key={sc.id} className={c.scene} style={{ ['--k' as string]: STRIP_COLOR[stripKind(sc)] }}>
            <u aria-hidden />
            <i>{sceneLabel(sc)}</i>
            <span><Button variant="bare" type="button" onClick={() => openCard(sc.id)} title="Open the card" style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer', textDecoration: 'underline dotted' }}>{sc.heading ?? sc.title}</Button></span>
            <em>{String(sc.est_duration || '').match(/\d+\s*\/\s*8/)?.[0]?.replace(/\s/g, '') ?? ''}</em>
            {doubtfulSceneOrdinals.has(sc.ordinal ?? -1) && <span style={{ color: 'var(--warn)', fontSize: '0.75rem', marginLeft: 4 }}>⚠ review</span>}
          </div>
        ))}

        {looksToday.length > 0 && (
          <>
            <PaperHead>Look changes</PaperHead>
            {looksToday.map((line) => <div key={line} className={c.where}>⚠ {line}</div>)}
          </>
        )}

        {facts.locations.length > 0 && (
          <>
            <PaperHead>Where</PaperHead>
            {facts.locations.map((name) => <div key={name} className={c.where}>{name}<span>{addresses.find((a) => a.name === name)?.address ?? ''}</span></div>)}
          </>
        )}

        <PaperHead>Cast</PaperHead>
        <div className={c.calls}>
          {facts.castEntries.length ? facts.castEntries.map(({ id, name }) => callRow(`c:${id}`, { character_id: id, character_name: name }, name)) : <p className={c.none}>No speaking cast in these scenes.</p>}
        </div>
        <PaperHead>Crew</PaperHead>
        <div className={c.calls}>
          {crew.length ? crew.map((m) => callRow(`u:${m.user_id}`, { crew_user_id: m.user_id }, m.username || 'Crew member', m.role)) : <p className={c.none}>No crew on this project yet.</p>}
        </div>
      </Paper>
    </div>
  );
}
