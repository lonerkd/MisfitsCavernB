'use client';

// The rehearse (R) days for the day out of days (4.10): the project's dated rehearsals, read once, matched to the board's
// cast by the record's character link or by name in its Who line. A failed read leaves the R columns out; the shoot days
// never wait on it.
import { useEffect, useMemo, useState } from 'react';
import { listRecords } from '@/lib/supabase/productionRecords';
import { rehearsalDays, type RehearsalCall, type RehearsalDays } from '@/lib/studio/stripboard';
import { useStudio } from '../StudioContext';

export function useRehearsalDays(cast: readonly string[]): RehearsalDays | null {
  const { project, scenes, castOf, castIdsOf } = useStudio();
  const [rows, setRows] = useState<RehearsalCall[] | null>(null);
  useEffect(() => {
    let live = true;
    listRecords(project.id, 'rehearsals').then(
      (r) => { if (live) setRows(r.map((x) => ({ date: x.date as string | null, character_id: x.character_id ?? null, participants: x.participants as string | null }))); },
      (e) => { console.error('Could not load rehearsals for the day out of days:', e); },
    );
    return () => { live = false; };
  }, [project.id]);
  // Character id → the name the board uses, from the same scene links the cast comes from.
  const nameOfId = useMemo(() => {
    const m = new Map<string, string>();
    for (const sc of scenes.rows) {
      const names = castOf(sc);
      castIdsOf(sc).forEach((id, i) => { if (id && names[i]) m.set(id, names[i]); });
    }
    return m;
  }, [scenes.rows, castOf, castIdsOf]);
  return useMemo(() => (rows ? rehearsalDays(rows, cast, nameOfId) : null), [rows, cast, nameOfId]);
}
