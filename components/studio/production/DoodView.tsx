'use client';

import React, { useMemo } from 'react';
import { Calendar } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { useProjectLocations } from '@/lib/studio';
import { placeResolver } from '@/lib/film/places';
import { DEFAULT_DAY_CAPACITY_EIGHTHS } from '@/lib/studio/shoot-days';
import { buildBoard, dayOutOfDays } from '@/lib/studio/stripboard';
import type { ProjectSettings } from '@/lib/types/settings';
import { useStudio } from '../StudioContext';
import { DoodTable, rehearsalLabel } from './DoodTable';
import { useRehearsalDays } from './useRehearsalDays';
import { PrintButton } from '@/components/ui/PrintButton';
import { doodDoc } from '@/lib/studio/dood-print';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

/**
 * Day out of days as its own view: the SAME engine and table as the Stripboard's "Day out of days" (`dayOutOfDays`, the
 * film graph's scene-to-character links, SW / W / WF / SWF / H, and R from the dated rehearsals), not a second calculation.
 */
export function DoodView() {
  const { project, scenes, castOf } = useStudio();
  const places = useProjectLocations(project.id);
  const capacity = (project.settings as ProjectSettings | null)?.dayLengthEighths ?? DEFAULT_DAY_CAPACITY_EIGHTHS;
  const placeOf = useMemo(() => placeResolver(places.rows), [places.rows]);
  const board = useMemo(() => buildBoard(scenes.rows, capacity, castOf, placeOf), [scenes.rows, capacity, castOf, placeOf]);
  const dood = useMemo(() => dayOutOfDays(board), [board]);
  const cast = useMemo(() => dood.map((r) => r.name), [dood]);
  const rehearsals = useRehearsalDays(cast);

  if (!scenes.rows.some((sc) => sc.shoot_day != null)) {
    return (
      <EmptyState
        icon={<Calendar size={26} />}
        title="No schedule yet"
        subtitle="Day out of days appears once scenes are scheduled to shoot days."
      />
    );
  }
  return (
    <div className={s.stack}>
      <ToolHeader icon={<Calendar size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.dood} title="Day out of days" purpose="Which days each cast member works."
        summary={<>{dood.length} cast · {board.filter((d) => d.scenes.length).length} shoot days</>}
        actions={<PrintButton label="the day out of days" build={() => {
          // The cells line up with the whole board (one per day), so the columns are the board's days, as the screen shows them.
          return doodDoc({ project: project.title, accent: project.accent_color, logo: project.logo_url, days: board.map((d) => d.day), rows: dood.map((r) => ({ name: r.name, cells: r.cells, worked: r.worked, rehearsed: (rehearsals?.dates ?? []).map((d) => !!rehearsals?.called.get(r.name)?.has(d)) })), rehearsals: (rehearsals?.dates ?? []).map(rehearsalLabel), generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) });
        }} />} />
      <div className={s.panel}><DoodTable board={board} dood={dood} rehearsals={rehearsals} /></div>
    </div>
  );
}
