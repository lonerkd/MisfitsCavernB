'use client';

// The Report flag on a page a share link opens (a mood board at /b/<token>, a project at /shared/<token>). The page never
// hands a stranger the board's or project's id, so a signed-in visitor resolves it from the token (get_shared_board_id,
// get_shared_project_id). Nobody signed in, the link closed, or the visitor already on the project: nothing shows.

import { useEffect, useState } from 'react';
import { ReportButton } from '@/components/ui/ReportButton';
import { canReadBoard, sharedBoardId, signedInUserId } from '@/lib/supabase/reports';
import { isOnTheFilm, sharedProjectId } from '@/lib/supabase/credit-requests';

export default function ReportSharedLink({ kind, token }: { kind: 'board' | 'project'; token: string }) {
  const [targetId, setTargetId] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!(await signedInUserId())) return;
        const id = kind === 'board' ? await sharedBoardId(token) : await sharedProjectId(token);
        if (!id) return;
        const mine = kind === 'board' ? await canReadBoard(id) : await isOnTheFilm(id);
        if (live && !mine) setTargetId(id);
      } catch {
        // A flag that cannot work out what it reports stays away; the page itself is unaffected.
      }
    })();
    return () => { live = false; };
  }, [kind, token]);

  if (!targetId) return null;
  return <ReportButton kind={kind} targetId={targetId} />;
}
