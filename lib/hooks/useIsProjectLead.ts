'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { awaitOSUser } from '@/lib/os';

/** Whether the signed-in user is the project's owner or a confirmed lead. The database decides the real rule; this only
 *  decides which controls are drawn (media version approval is the owner's and the leads', not every shaper's). */
export function useIsProjectLead(projectId: string | null | undefined, isOwner: boolean): boolean {
  const [lead, setLead] = useState<{ projectId: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (isOwner || !projectId) return;
    let alive = true;
    (async () => {
      const me = await awaitOSUser();
      if (!me) return;
      const { data } = await supabase.from('project_crew').select('role, status').eq('project_id', projectId).eq('user_id', me.id).maybeSingle();
      if (alive) setLead({ projectId, ok: data?.role === 'lead' && (data.status ?? 'confirmed') === 'confirmed' });
    })();
    return () => { alive = false; };
  }, [projectId, isOwner]);
  return isOwner || (!!projectId && lead?.projectId === projectId && lead.ok);
}
