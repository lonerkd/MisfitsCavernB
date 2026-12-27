'use client';

// The director's live day: one calm, read-only page for a phone on a shoot day (BACKLOG 3.51, slice 19). Where the day stands in
// a sentence, whether the pages are on pace, the scene being shot now with its shots planned and covered, and what is left. It reads
// what On set and the script supervisor write, through the person's own access, and refreshes every 30 seconds.
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOSGate } from '@/lib/os';
import { SkeletonList } from '@/components/ui/Skeleton';
import { getLiveDayData } from '@/lib/supabase/today';
import { liveDay, pagesInWords, type LiveDay } from '@/lib/today/live-day';
import { localDay } from '@/lib/today/core';
import c from './direct.module.css';
import { usePillStage } from '@/lib/os/PillContext';

type Data = Awaited<ReturnType<typeof getLiveDayData>>;
const when = (d: string | null) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : 'an undated day');

export default function LiveDayPage() {
  useOSGate();
  const { projectId } = useParams<{ projectId: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(() => {
    getLiveDayData(projectId, localDay()).then((d) => { setData(d); setFailed(false); setNow(new Date()); }, (e) => { console.error('Could not read the live day:', e); setFailed(true); });
  }, [projectId]);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 30_000);
    return () => window.clearInterval(t);
  }, [load]);

  const day: LiveDay | null = data?.sheet ? liveDay({ sheet: data.sheet, clockRows: data.clockRows, scenes: data.scenes, shots: data.shots, takes: data.takes, now }) : null;

  usePillStage({ module: 'studio', title: data?.title ? `Live day · ${data.title}` : 'Live day', fields: day && data?.sheet ? [{ label: 'Day', value: `${data.sheet.shoot_day}` }, { label: 'Now', value: day.state }] : [] });

  return (
    <div className={c.page}>
      <p className={c.back}><Link href="/community">← Your day</Link></p>
      <h1 className={c.title}>{data?.title ?? 'Live day'}</h1>
      {!data && !failed && <SkeletonList label="Reading the day" rows={3} height={40} gap={8} />}
      {failed && <p role="alert">Could not read the day. Check your connection; this page tries again in half a minute.</p>}
      {data && !data.sheet && (
        <p role="status">{data.next ? `No shoot day today. The next is ${when(data.next.shoot_date)}, day ${data.next.shoot_day}.` : 'No dated shoot day yet. Date a call sheet in Schedule and it shows here.'}</p>
      )}
      {day && data?.sheet && (
        <>
          <section aria-label="Where the day stands">
            <h2 className={c.head}>Day {data.sheet.shoot_day}</h2>
            <p role="status" className={c.line}>{day.state}</p>
            {day.pace && <p className={c.line}>{day.pace}</p>}
          </section>
          {day.noScenes && <p>No scenes are planned for this day yet.</p>}
          {day.allDone && <p>Every scene of the day is shot.</p>}
          {day.now && (
            <section aria-label="Shooting now">
              <h2 className={c.head}>Now: scene {day.now.scene_number}</h2>
              <p className={c.line}>{day.now.heading} · {pagesInWords(day.now.eighths)}</p>
              <p className={c.line}>{day.now.covered} of {day.now.planned} planned shots covered{day.now.atRisk ? ' · at risk at this pace' : ''}</p>
              {day.now.uncoveredLines != null && day.now.uncoveredLines > 0 && <p className={c.line}>{day.now.uncoveredLines} lines no selected take covers yet</p>}
              <ul aria-label="Shots now" className={c.list}>
                {day.now.shots.map((s) => <li key={s.id}>{s.shot}{s.omitted ? ' · omitted' : s.covered ? ' · covered' : s.shot_done ? ' · shot, none circled' : ' · to shoot'}</li>)}
              </ul>
            </section>
          )}
          {day.left.length > 0 && (
            <section aria-label="Left today">
              <h2 className={c.head}>Left today</h2>
              <ul className={c.list}>
                {day.left.map((s) => <li key={s.id}>Scene {s.scene_number} · {s.heading} · {s.covered} of {s.planned} shots covered{s.atRisk ? ' · at risk' : ''}</li>)}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
