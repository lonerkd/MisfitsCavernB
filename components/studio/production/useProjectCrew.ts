'use client';

// The project's crew, read so that a failed read is never mistaken for an empty
// crew: `known` is false until this project's rows have arrived, `failed` says
// the latest read did not. A later failed refresh keeps the rows already read.

import { useEffect } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { getProjectCrew, type CrewMember } from '@/lib/supabase/crew-management';

const NONE: CrewMember[] = [];

/** `changed` re-reads when it changes (the live crew's signature). */
export function useProjectCrew(projectId: string | null, changed = '') {
  const read = useLoad(
    projectId ? `${projectId}:${changed}` : null,
    async () => ({ projectId, rows: await getProjectCrew(projectId!) }),
  );
  const known = !!read.data && read.data.projectId === projectId;
  useEffect(() => { if (read.error) console.error('Failed to read the project crew:', read.error); }, [read.error]);
  return { rows: known ? read.data!.rows : NONE, known, failed: !!read.error, reload: read.reload };
}
