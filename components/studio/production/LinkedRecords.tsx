'use client';

// How many of the role tools' records name a person or a vendor (BACKLOG 3.79), each count opening its tool.
import React, { useMemo } from 'react';
import { useLiveRows } from '@/lib/studio/live';
import { recordsByTarget, type KindCount } from '@/lib/studio/record-links';
import { RECORD_PRINT } from '@/lib/studio/records-print';
import { listRecordLinkSummary, type RecordKind, type RecordLinkSummary } from '@/lib/supabase/productionRecords';
import type { ProductionView } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';

/** The view that lists this kind of record today. */
export function viewOfKind(kind: string): ProductionView | null {
  if (kind === 'wraps') return 'reports';
  if (kind === 'permits') return 'paperwork';
  return (RECORD_PRINT[kind as RecordKind]?.view as ProductionView | undefined) ?? null;
}

/** For each person or vendor, the records naming them; `failed` when they could not be read, so no count is not mistaken for none. */
export function useLinkedRecordCounts(column: 'person_id' | 'vendor_id') {
  const { project } = useStudio();
  const linked = useLiveRows<RecordLinkSummary>({
    scope: project.id, table: 'production_records', filter: `project_id=eq.${project.id}`,
    load: () => listRecordLinkSummary(project.id), keyOf: (r) => String(r.id),
    exclude: (r) => !r[column], copy: `production_records-${column}`,
  });
  const byId = useMemo(() => recordsByTarget(linked.rows, column), [linked.rows, column]);
  return { byId, failed: linked.status === 'error' };
}

export function LinkedRecords({ name, counts }: { name: string; counts: KindCount[] | undefined }) {
  const { goTo } = useStudio();
  if (!counts?.length) return null;
  return (
    <div className={s.row} style={{ gap: 4, flexWrap: 'wrap' }} onClick={(e) => e.stopPropagation()}>
      {counts.map((k) => {
        const view = viewOfKind(k.kind);
        const text = `${k.label}: ${k.count}`;
        return view ? (
          <Button key={k.kind} type="button" variant="quiet" size="sm" onClick={() => goTo('production', view)}
            aria-label={`Open ${k.label}: ${k.count} record${k.count === 1 ? '' : 's'} naming ${name}`}>{text}</Button>
        ) : <span key={k.kind} className={s.hint}>{text}</span>;
      })}
    </div>
  );
}
