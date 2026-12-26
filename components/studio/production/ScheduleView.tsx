'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { listIssuedAuditionDayNotes } from '@/lib/supabase/casting';
import { auditionDayLine, type AuditionDayNote } from '@/lib/casting/audition-day';
import EmptyState from '@/components/ui/EmptyState';
import { Calendar, PenLine } from 'lucide-react';
import { useBreakdown } from '@/lib/breakdown';
import { sceneCosts } from '@/lib/studio/scene-cost';
import { StripboardView } from './StripboardView';
import { CallSheetsPanel } from './CallSheetsPanel';
import { useStudio } from '../StudioContext';
import { BriefHints } from '@/components/brief/BriefHints';
import s from '../studio.module.css';
import { ToolHeader } from '../ToolHeader';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { scheduleSummary } from '@/lib/studio/stripboard';
import { Button } from '@/components/ui/Button';

/**
 * The shooting schedule for the selected script: the stripboard (days,
 * strips, day out of days) and the call sheets. Scene headings, cast and page
 * counts come from the screenplay; days and status are set here.
 */
export function ScheduleView({ crew }: { crew: Array<{ user_id: string; role: string; username?: string }> }) {
  const { project, scenes, scriptId, isOwner } = useStudio();
  const bd = useBreakdown(project.id);
  const [auditions, setAuditions] = useState<AuditionDayNote[]>([]);
  useEffect(() => {
    let alive = true;
    listIssuedAuditionDayNotes(project.id).then((r) => { if (alive) setAuditions(r); }, (e) => console.error('Could not load audition days:', e));
    return () => { alive = false; };
  }, [project.id]);
  const elementCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of bd.tags.rows) m.set(t.scene_id, (m.get(t.scene_id) ?? 0) + 1);
    return m;
  }, [bd.tags.rows]);
  // What each scene and day costs (the same figures as Money), from the breakdown this view already reads. Not given until
  // the breakdown has loaded cleanly: a half-read breakdown would put wrong money on the board.
  const costsOk = bd.status !== 'loading' && bd.status !== 'error';
  const costs = useMemo(() => (costsOk ? sceneCosts({
    scenes: scenes.rows.map((r) => ({ id: r.id, shoot_day: r.shoot_day ?? null })),
    categories: bd.categories.rows, elements: bd.elements.rows, tags: bd.tags.rows,
  }) : null), [costsOk, scenes.rows, bd.categories.rows, bd.elements.rows, bd.tags.rows]);

  if (!scenes.rows.length) {
    return (
      <EmptyState
        icon={<Calendar size={26} />}
        title="No scenes to schedule"
        subtitle="The schedule is built from the screenplay’s scene headings."
        action={scriptId ? <Button href={`/editor?script=${scriptId}`} leftIcon={<PenLine size={12} aria-hidden />}>Open ScriptOS</Button> : undefined}
      />
    );
  }

  return (
    <div className={s.stack} style={{ gap: 24 }}>
      <ToolHeader icon={<Calendar size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.schedule} title="Schedule"
        purpose="The stripboard and the call sheets: which scenes shoot on which day."
        accent={project.accent_color}
        summary={<>{scheduleSummary(scenes.rows)}</>} />
      <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={[]} place="schedule" isOwner={isOwner} />
      {auditions.length > 0 && (
        <ul className={s.stack} style={{ gap: 4, margin: 0, padding: 0, listStyle: 'none' }} data-testid="schedule-auditions">
          {auditions.map((a) => <li key={a.id} style={{ fontSize: 13 }}>{auditionDayLine(a)}</li>)}
        </ul>
      )}
      <StripboardView elementCounts={elementCounts} costs={costs} />
      <CallSheetsPanel scenes={scenes.rows} crew={crew} />
    </div>
  );
}
