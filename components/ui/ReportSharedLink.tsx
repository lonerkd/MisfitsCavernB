'use client';

// The Report flag on a page a share link opens (a mood board at /b/<token>, a project at /shared/<token>, a script at
// /s/<token>, a review link at /review/<token>) and on a person's own page (/u/<username>). The page never hands a
// stranger an id, so a signed-in visitor resolves it. Nobody signed in, the link closed, or the visitor already on the
// project (or it is their own page): nothing shows.

import { useEffect, useState } from 'react';
import { ReportButton } from '@/components/ui/ReportButton';
import { canReadBoard, personId, reviewLinkId, sharedBoardId, sharedScriptId, signedInUserId } from '@/lib/supabase/reports';
import { isOnTheFilm, sharedProjectId } from '@/lib/supabase/credit-requests';

export type SharedKind = 'board' | 'project' | 'script' | 'review' | 'profile';

async function targetOf(kind: SharedKind, token: string, me: string): Promise<string | null> {
  // The database answers these three only to somebody who is not on the project.
  if (kind === 'script') return sharedScriptId(token);
  if (kind === 'review') return reviewLinkId(token);
  if (kind === 'profile') { const id = await personId(token); return id === me ? null : id; }
  const id = kind === 'board' ? await sharedBoardId(token) : await sharedProjectId(token);
  if (!id) return null;
  return (kind === 'board' ? await canReadBoard(id) : await isOnTheFilm(id)) ? null : id;
}

/** `token` is the share token, or the username on a person's page. */
export default function ReportSharedLink({ kind, token }: { kind: SharedKind; token: string }) {
  const [targetId, setTargetId] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const me = await signedInUserId();
        if (!me) return;
        const id = await targetOf(kind, token, me);
        if (live) setTargetId(id);
      } catch {
        // A flag that cannot work out what it reports stays away; the page itself is unaffected.
      }
    })();
    return () => { live = false; };
  }, [kind, token]);

  if (!targetId) return null;
  return <ReportButton kind={kind} targetId={targetId} />;
}
