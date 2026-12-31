'use client';

// The saved versions of the open script: read once per script — the server's copies first, this device's
// copies when the server has none or cannot be reached — and which script they belong to, so Compare can
// show its loading state honestly. Locking a new version stays in the page (it toasts and appends).

import { useEffect, useState } from 'react';
import { fetchRevisionsDB, getRevisions, type Revision } from '@/lib/scriptos/revisions';

export function useScriptRevisions(p: {
  currentScript: { id: string } | null;
  toast: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const { currentScript, toast } = p;
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [revisionsFor, setRevisionsFor] = useState<string | null>(null);

  useEffect(() => {
    if (!currentScript) return;
    let active = true;
    (async () => {
      // A failed fetch must not leave Compare on "Reading the versions…" forever: fall back to this device's copies and say so.
      const remote = await fetchRevisionsDB(currentScript.id).catch(() => { if (active) toast('Could not load the saved versions from the server; showing this device’s copies.', 'error'); return [] as Awaited<ReturnType<typeof fetchRevisionsDB>>; });
      if (!active) return;
      setRevisions(remote.length > 0 ? remote : await getRevisions(currentScript.id));
      if (active) setRevisionsFor(currentScript.id);
    })();
    return () => { active = false; };
  }, [currentScript, toast]);

  return { revisions, setRevisions, revisionsFor };
}
