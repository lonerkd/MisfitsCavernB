'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { currentConnection, holdBackgroundWork } from '@/lib/offline/bandwidth';
import { refreshKept, staleKeptProjects } from '@/lib/offline/refresh-kept';

// Kept projects hold the pages of the deploy they were kept under. On the first visit of a session that has a connection, fetch
// again the ones kept a day or more ago, quietly, so offline opens current code. Shows nothing; a failure leaves the old copy.
export function KeptRefresher() {
  useEffect(() => {
    // Data Saver or a 2g link: the quiet refresh waits for another visit (a kept copy a day old still opens offline).
    if (!navigator.onLine || holdBackgroundWork(currentConnection())) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const userId = (await supabase.auth.getSession()).data.session?.user.id;
      if (!userId || cancelled) return;
      const ids = staleKeptProjects(localStorage, userId, new Date());
      if (!ids.length) return;
      const { keepProjectNow } = await import('@/lib/offline/keep');
      await refreshKept(ids, (id) => (cancelled || !navigator.onLine ? Promise.reject(new Error('stopped')) : keepProjectNow(id, userId)));
    }, 15_000); // after the page has settled
    return () => { cancelled = true; window.clearTimeout(t); };
  }, []);
  return null;
}
