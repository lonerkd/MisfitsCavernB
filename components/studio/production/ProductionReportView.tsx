'use client';

import React, { useMemo, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { FileText, Printer } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useCallSheets, useSetLog, useShootDays, type CallSheet } from '@/lib/studio';
import { useLiveRows } from '@/lib/studio/live';
import { listRecordLinkSummary, type RecordLinkSummary } from '@/lib/supabase/productionRecords';
import { recordsByTarget } from '@/lib/studio/record-links';
import { dayClock } from '@/lib/studio/onset';
import { dailyReports, hasWrapText, newWrapNote, type WrapNote } from '@/lib/studio/daily-reports';
import { productionReportDoc } from '@/lib/studio/production-report-print';
import { printDocument } from '@/lib/print/print';
import { useStudio } from '../StudioContext';
import { cx } from '../ui';
import { ToolHeader } from '../ToolHeader';
import { useSettingsList } from './useSettingsList';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

const shortDate = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/**
 * The daily production report (DPR), one per shoot day: what was shot, the pages, the call and wrap times, counted from the
 * call sheet, the scenes and the set log, and what was written at wrap (incidents, notes). Wrap reports were a second tool that
 * asked for the same numbers by hand; they are folded in here (owner, 2026-12-05). Their records (`wraps`) are kept and read by day.
 */
export function ProductionReportView() {
  const { project, scenes, shots } = useStudio();
  const { toast } = useToast();
  const sheets = useCallSheets(project.id);
  const log = useSetLog(project.id);
  const wraps = useSettingsList('wraps', { find: false });
  const days = useShootDays(project.id);
  // The other records that name each shoot day (media offloads, wrap notes from elsewhere), counted on its report.
  const linked = useLiveRows<RecordLinkSummary>({
    scope: project.id, table: 'production_records', filter: `project_id=eq.${project.id}`,
    load: () => listRecordLinkSummary(project.id), keyOf: (r) => String(r.id),
    exclude: (r) => !r.shoot_day_id || r.kind === 'wraps', copy: 'production_records-days',
  });
  const linkedByDay = useMemo(() => recordsByTarget(linked.rows, 'shoot_day_id'), [linked.rows]);
  const dayByNumber = useMemo(() => new Map(days.rows.map((d) => [d.day_number, d])), [days.rows]);
  const numberOfDay = useMemo(() => new Map(days.rows.map((d) => [d.id, d.day_number])), [days.rows]);

  const rows = useMemo(() => dailyReports(sheets.rows, wraps.items as WrapNote[], (id) => numberOfDay.get(id)), [sheets.rows, wraps.items, numberOfDay]);

  const figures = (day: number, sheet: CallSheet | null) => {
    const dayScenes = scenes.rows.filter((sc) => sc.shoot_day === day);
    const dayShots = shots.rows.filter((sh) => dayScenes.some((sc) => sc.id === sh.scene_id));
    const clock = dayClock(sheet ? log.rows.filter((r) => r.call_sheet_id === sheet.id) : []);
    const eighths = dayScenes.reduce((t, sc) => { const m = String(sc.est_duration || '').match(/(\d+)\/8/); return t + (m ? Number(m[1]) : 0); }, 0);
    const done = dayScenes.filter((sc) => sc.status === 'wrapped' || sc.status === 'shot');
    return { dayScenes, dayShots, clock, eighths, done };
  };

  const printReport = (day: number, sheet: CallSheet | null, wrap: WrapNote | null, extra: WrapNote[]) => {
    const f = figures(day, sheet);
    const date = sheet?.shoot_date ?? (wrap?.date || null);
    const ok = printDocument(productionReportDoc({
      project: project.title,
      accent: project.accent_color, logo: project.logo_url,
      day,
      date: date ? shortDate(date) : null,
      call: f.clock.call ? f.clock.call.slice(0, 5) : '',
      wrap: f.clock.wrap ? f.clock.wrap.slice(0, 5) : '',
      scenes: f.dayScenes.map((sc) => ({ number: sc.scene_number, heading: sc.heading ?? sc.title ?? '', status: sc.status ?? 'planned' })),
      scenesDone: f.done.length,
      eighths: f.eighths,
      shots: f.dayShots.map((sh) => ({ number: sh.shot_number, scene: f.dayScenes.find((sc) => sc.id === sh.scene_id)?.scene_number ?? '?', size: sh.shot_size ?? null, status: sh.status ?? 'planned' })),
      shotsGot: f.dayShots.filter((sh) => sh.status === 'shot').length,
      notes: sheet?.notes ?? null,
      // Every wrap record of the day prints, the newest first, as the page shows them.
      incidents: [wrap, ...extra].map((w) => w?.incidents?.trim()).filter(Boolean).join('\n\n') || null,
      wrapNotes: [wrap, ...extra].map((w) => w?.notes?.trim()).filter(Boolean).join('\n\n') || null,
      generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    }));
    if (!ok) toast('Could not open the print dialog.', 'error');
  };

  // Writing the wrap for a day: the record for that day is updated, or one is made. Saves go through the shared list (errors say so).
  const saveWrap = async (day: number, sheet: CallSheet | null, wrap: WrapNote | null, fields: { incidents: string; notes: string }) => {
    const items = wraps.items as WrapNote[];
    // The note links its shoot day, so it stays with that day if the days are renumbered.
    const dayId = dayByNumber.get(day)?.id ?? null;
    const next = wrap
      ? items.map((w) => (w.id === wrap.id ? { ...w, ...fields, shoot_day_id: w.shoot_day_id ?? dayId } : w))
      : [...items, newWrapNote(day, sheet?.shoot_date ?? new Date().toISOString().slice(0, 10), fields, `w-${crypto.randomUUID()}`, dayId)];
    return wraps.save(next as typeof wraps.items);
  };

  if (rows.length === 0) {
    return <EmptyState icon={<FileText size={26} />} title="No shoot days yet" subtitle="Schedule scenes and issue call sheets first." />;
  }

  return (
    <div className={s.stack}>
      <ToolHeader icon={<FileText size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.reports} title="Production reports" purpose="The end-of-day report for each shoot day: what was shot, the times, and what was written at wrap."
        summary={<>{rows.length} day{rows.length === 1 ? '' : 's'} · {rows.filter((r) => hasWrapText(r.wrap)).length} wrapped with notes</>} />
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((r) => {
          const f = figures(r.day, r.sheet);
          const date = r.sheet?.shoot_date ?? (r.wrap?.date || null);
          const dayRow = dayByNumber.get(r.day);
          const dayLinks = dayRow ? linkedByDay.get(dayRow.id) : undefined;
          return (
            <li key={r.day} className={s.panel} style={{ padding: 12 }}>
              <div className={s.row} style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--mono)', fontWeight: 700 }}>Day {r.day}</span>
                <span className={s.hint}>{date ? new Date(date + 'T00:00').toLocaleDateString() : 'No date'}</span>
                <span className={s.hint}>{f.done.length}/{f.dayScenes.length} scenes</span>
                {f.dayShots.length > 0 && <span className={s.hint}>{f.dayShots.filter((sh) => sh.status === 'shot').length}/{f.dayShots.length} shots</span>}
                {!r.sheet && <span className={s.hint}>no call sheet</span>}
                {dayLinks?.length ? <span className={s.hint}>{dayLinks.map((x) => `${x.count} ${x.label.toLowerCase()}`).join(', ')}</span> : null}
                <button type="button" className={cx(s.btn, s.small)} style={{ marginLeft: 'auto' }} onClick={() => printReport(r.day, r.sheet, r.wrap, r.extra)}>
                  <Printer size={12} aria-hidden /> Print report
                </button>
              </div>
              <WrapNotes key={r.wrap?.id ?? `new-${r.day}`} day={r.day} wrap={r.wrap} canWrite={wraps.canWrite} onSave={(fields) => saveWrap(r.day, r.sheet, r.wrap, fields)} />
              {r.wrap && (r.wrap.shotsGot > 0 || r.wrap.pages) && (
                <p className={s.hint} style={{ margin: '6px 0 0', fontSize: 12 }}>Typed at wrap: {r.wrap.shotsGot} shots{r.wrap.pages ? `, ${r.wrap.pages} pp` : ''}</p>
              )}
              {r.extra.map((x) => (
                <p key={x.id} className={s.hint} style={{ margin: '6px 0 0', fontSize: 12, whiteSpace: 'pre-wrap' }}>
                  Another wrap note for this day{x.date ? ` (${x.date})` : ''}: {[x.incidents && `Incidents: ${x.incidents}`, x.notes].filter(Boolean).join(' · ') || 'empty'}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function WrapNotes({ day, wrap, canWrite, onSave }: { day: number; wrap: WrapNote | null; canWrite: boolean; onSave: (fields: { incidents: string; notes: string }) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [incidents, setIncidents] = useState(wrap?.incidents ?? '');
  const [notes, setNotes] = useState(wrap?.notes ?? '');
  const [busy, setBusy] = useState(false);
  const written = hasWrapText(wrap);
  const changed = incidents !== (wrap?.incidents ?? '') || notes !== (wrap?.notes ?? '');

  if (!open) {
    return (
      <div style={{ marginTop: 6 }}>
        {written && (
          <div className={s.hint} style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>
            {wrap?.incidents?.trim() && <div><b>Incidents:</b> {wrap.incidents}</div>}
            {wrap?.notes?.trim() && <div>{wrap.notes}</div>}
          </div>
        )}
        {canWrite && <button type="button" className={cx(s.btnGhost, s.small)} style={{ marginTop: 4 }} onClick={() => {
          // An edit starts from the record as it is now, so a crew member's newer save (Realtime) is never written over.
          setIncidents(wrap?.incidents ?? ''); setNotes(wrap?.notes ?? ''); setOpen(true);
        }}>
          {written ? 'Edit the wrap notes' : 'Write the wrap notes'}
        </button>}
      </div>
    );
  }
  return (
    <form style={{ marginTop: 8 }} onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      try { if (await onSave({ incidents, notes })) setOpen(false); } finally { setBusy(false); }
    }}>
      <label className={s.field}>
        <span className={s.label}>Incidents, day {day}</span>
        <textarea className={s.textarea} value={incidents} onChange={(e) => setIncidents(e.target.value)} rows={2} />
      </label>
      <label className={s.field} style={{ marginTop: 8 }}>
        <span className={s.label}>Wrap notes, day {day}</span>
        <textarea className={s.textarea} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </label>
      <div className={s.row} style={{ gap: 8, marginTop: 8 }}>
        <button type="submit" className={cx(s.btnPrimary, s.small)} disabled={busy || !changed}>Save</button>
        <button type="button" className={cx(s.btnGhost, s.small)} onClick={() => { setIncidents(wrap?.incidents ?? ''); setNotes(wrap?.notes ?? ''); setOpen(false); }}>Cancel</button>
      </div>
    </form>
  );
}
