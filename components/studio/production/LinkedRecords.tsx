'use client';

// How many of the role tools' records name a thing of the project (BACKLOG 3.79), each count opening its tool, and the open
// casting calls for a character.
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveRows } from '@/lib/studio/live';
import { castingCallsByCharacter, recordsByTarget, type CastingCallLink, type KindCount } from '@/lib/studio/record-links';
import { RECORD_PRINT } from '@/lib/studio/records-print';
import { listRecordLinkSummary, type LinkColumn, type RecordKind, type RecordLinkSummary } from '@/lib/supabase/productionRecords';
import { listOpenCastingCalls } from '@/lib/supabase/jobs';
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

/**
 * The one reader of what the role tools' records name (BACKLOG 3.79): for each place, person, shoot day, vendor, budget line
 * or character, the records that link it, by tool. Every surface that counts them uses this hook, so the read, its live
 * updates and its offline copy are one implementation. `skipKinds` leaves out the records a surface already shows in full
 * (a day's own wrap notes on its report). `failed` when they could not be read, so no count is not mistaken for none.
 */
export function useLinkedRecordCounts(column: LinkColumn, opts: { skipKinds?: readonly string[] } = {}) {
  const { project } = useStudio();
  const skip = opts.skipKinds ?? NO_KINDS;
  const skipKey = skip.join(',');
  const linked = useLiveRows<RecordLinkSummary>({
    scope: project.id, table: 'production_records', filter: `project_id=eq.${project.id}`,
    load: () => listRecordLinkSummary(project.id), keyOf: (r) => String(r.id),
    exclude: (r) => !r[column] || skip.includes(r.kind), copy: `production_records-${column}${skipKey ? `-${skipKey}` : ''}`,
  });
  const byId = useMemo(() => recordsByTarget(linked.rows, column), [linked.rows, column]);
  return { byId, failed: linked.status === 'error' };
}
const NO_KINDS: readonly string[] = [];

/**
 * The open casting calls of the project, by the character each one is for (`jobs.character_id`): the character's card and
 * the call sheet's cast rows read the same answer. `failed` when the board could not be read.
 */
export function useOpenCastingCalls(projectId: string) {
  const [state, setState] = useState<{ for: string; byCharacter: Map<string, CastingCallLink[]>; failed: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    listOpenCastingCalls(projectId).then(
      (rows) => { if (live) setState({ for: projectId, byCharacter: castingCallsByCharacter(rows), failed: false }); },
      () => { if (live) setState({ for: projectId, byCharacter: new Map(), failed: true }); },
    );
    return () => { live = false; };
  }, [projectId]);
  const mine = state?.for === projectId ? state : null;
  return { byCharacter: mine?.byCharacter ?? EMPTY_CALLS, failed: !!mine?.failed };
}
const EMPTY_CALLS = new Map<string, CastingCallLink[]>();

/** A character's open casting calls, each a link to its posting. */
export function CastingCallLinks({ name, calls, className }: { name: string; calls: CastingCallLink[] | undefined; className?: string }) {
  if (!calls?.length) return null;
  return (
    <span className={className ?? s.hint} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: 0 }} onClick={(e) => e.stopPropagation()}>
      {calls.map((j) => (
        <Link key={j.id} href={`/jobs/${j.id}`} aria-label={`Open the casting call for ${name}: ${j.title}`}>Casting call open</Link>
      ))}
    </span>
  );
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
