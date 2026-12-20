import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase/client';

/** The person looking at the Lounge is online by definition; the presence channel takes a few seconds to say so. */
export function withSelf(ids: Set<string>, selfId: string | null | undefined): Set<string> {
  if (!selfId || ids.has(selfId)) return ids;
  return new Set([...ids, selfId]);
}

export function useOnlinePresence(currentUserId: string | null | undefined): Set<string> {
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!currentUserId) return;
    const ch = supabase.channel('lounge-presence', { config: { private: true, presence: { key: currentUserId } } });
    ch.on('presence', { event: 'sync' }, () => {
      setOnlineIds(new Set(Object.keys(ch.presenceState())));
    }).subscribe(async (status) => {
      if (status === 'SUBSCRIBED') await ch.track({ online_at: Date.now() });
    });
    return () => { supabase.removeChannel(ch); };
  }, [currentUserId]);

  return useMemo(() => withSelf(onlineIds, currentUserId), [onlineIds, currentUserId]);
}
