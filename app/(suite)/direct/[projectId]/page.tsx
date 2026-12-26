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
import c from '../../call/[id]/call.module.css';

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

  return (
    <main className={c.page ?? undefined} style={{ maxWidth: 560, margin: '0 auto', padding: 16, display: 'grid', gap: 16 }}>
      <p style={{ margin: 0 }}><Link href="/community">← Your day</Link></p>
      <h1 style={{ margin: 0, fontSize: 24 }}>{data?.title ?? 'Live day'}</h1>
      {!data && !failed && <SkeletonList label="Reading the day" rows={3} height={40} gap={8} />}
      {failed && <p role="alert">Could not read the day. Check your connection; this page tries again in half a minute.</p>}
      {data && !data.sheet && (
        <p role="status">{data.next ? `No shoot day today. The next is ${when(data.next.shoot_date)}, day ${data.next.shoot_day}.` : 'No dated shoot day yet. Date a call sheet in Schedule and it shows here.'}</p>
      )}
      {day && data?.sheet && (
        <>
          <section aria-label="Where the day stands">
            <h2 style={{ margin: 0, fontSize: 17 }}>Day {data.sheet.shoot_day}</h2>
            <p role="status" style={{ margin: '4px 0' }}>{day.state}</p>
            {day.pace && <p style={{ margin: 0 }}>{day.pace}</p>}
          </section>
          {day.noScenes && <p>No scenes are planned for this day yet.</p>}
          {day.allDone && <p>Every scene of the day is shot.</p>}
          {day.now && (
            <section aria-label="Shooting now">
              <h2 style={{ margin: 0, fontSize: 17 }}>Now: scene {day.now.scene_number}</h2>
              <p style={{ margin: '4px 0' }}>{day.now.heading} · {pagesInWords(day.now.eighths)}</p>
              <p style={{ margin: '4px 0' }}>{day.now.covered} of {day.now.planned} planned shots covered{day.now.atRisk ? ' · at risk at this pace' : ''}</p>
              {day.now.uncoveredLines != null && day.now.uncoveredLines > 0 && <p style={{ margin: '4px 0' }}>{day.now.uncoveredLines} lines no selected take covers yet</p>}
              <ul aria-label="Shots now" style={{ margin: 0, paddingLeft: 18 }}>
                {day.now.shots.map((s) => <li key={s.id}>{s.shot}{s.omitted ? ' · omitted' : s.covered ? ' · covered' : s.shot_done ? ' · shot, none circled' : ' · to shoot'}</li>)}
              </ul>
            </section>
          )}
          {day.left.length > 0 && (
            <section aria-label="Left today">
              <h2 style={{ margin: 0, fontSize: 17 }}>Left today</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {day.left.map((s) => <li key={s.id}>Scene {s.scene_number} · {s.heading} · {s.covered} of {s.planned} shots covered{s.atRisk ? ' · at risk' : ''}</li>)}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
