'use client';

// Who plays each character in the open project (character_castings), and the
// project's people to cast from. Loaded per project; `castCharacter` sets or
// clears one casting, and says why when it can't.

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { awaitOSUser } from '@/lib/os';
import { getCastingsForProject, removeCasting, setCasting, type Casting } from '@/lib/supabase/casting';
import { useProjectCrew } from '@/components/studio/production/useProjectCrew';

export function useScriptCasting(projectId: string | undefined) {
  const { toast } = useToast();
  const [castings, setCastings] = useState<Record<string, Casting>>({});
  const crew = useProjectCrew(projectId ?? null);
  // The character bible shows its own bar; this also reaches the breakdown panel's owner list.
  useEffect(() => { if (crew.failed) toast('Could not read the project’s crew.', 'error'); }, [crew.failed, toast]);

  // No project, no casting; a project's own load in the effect below.
  useOnChange(projectId, (id) => { if (!id) setCastings({}); });
  useEffect(() => {
    if (!projectId) return;
    getCastingsForProject(projectId).then(setCastings).catch(console.error);
  }, [projectId]);

  /** An empty `crewUserId` clears the casting. */
  const castCharacter = useCallback(async (characterId: string, characterName: string, crewUserId: string) => {
    if (!projectId) return;
    const origin = undoOrigin();
    const before = castings[characterName.toUpperCase()]?.crew_user_id ?? null;
    try {
      const auth = { user: await awaitOSUser() };
      if (!auth.user) return;
      const me = auth.user.id;
      if (!crewUserId) {
        await removeCasting(projectId, characterId, characterName);
        setCastings((prev) => { const next = { ...prev }; delete next[characterName.toUpperCase()]; return next; });
        // Clearing a role takes back who was cast: Undo casts them again.
        if (before) pushUndo(`Cleared the casting of ${characterName}`, async () => { await setCasting(projectId, characterId, characterName, before, me); setCastings(await getCastingsForProject(projectId)); }, origin, undefined, async () => { await removeCasting(projectId, characterId, characterName); setCastings((prev) => { const next = { ...prev }; delete next[characterName.toUpperCase()]; return next; }); });
        return;
      }
      await setCasting(projectId, characterId, characterName, crewUserId, auth.user.id);
      setCastings(await getCastingsForProject(projectId));
    } catch (e: unknown) {
      toast((e as { message?: string } | null)?.message || 'Could not update casting', 'error');
    }
  }, [projectId, toast, castings]);

  return { castings, projectCrew: crew.rows, crewKnown: crew.known, crewFailed: crew.failed, reloadCrew: crew.reload, castCharacter };
}
