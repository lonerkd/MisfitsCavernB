'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';

export interface RosterPerson { id: string; name: string }

/** Who is in a room, read from its presence state (each person publishes `{ id, name, joinedAt }` when they take a seat). */
export function rosterOf(state: Record<string, Array<{ name?: string }>>): RosterPerson[] {
  return Object.entries(state).map(([id, metas]) => ({ id, name: metas[0]?.name?.trim() || 'Someone' })).sort((a, b) => a.name.localeCompare(b.name));
}

/** "Sam, Jordan and 2 more" for a row's tooltip and spoken name. */
export function rosterLabel(people: RosterPerson[], shown = 3): string {
  const names = people.slice(0, shown).map((p) => p.name);
  const rest = people.length - names.length;
  if (rest > 0) return `${names.join(', ')} and ${rest} more`;
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
}

/**
 * Who is in each voice room, for people who are not in the call. The room's presence topic (`voice:<channel>`) is already readable
 * by anyone who can see the channel (`realtime: topic readers`), so the rail only listens: it never tracks, so it never takes a
 * seat and is never counted. The room the person is in is left out (its own row reads the call), and the voice hook closes a
 * watcher on its topic before it joins.
 */
export function useVoiceRoster(channelIds: string[], inCallId: string | null): Record<string, RosterPerson[]> {
  const [rosters, setRosters] = useState<Record<string, RosterPerson[]>>({});
  const key = channelIds.filter((id) => id !== inCallId).sort().join(',');
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    const chans = ids.map((id) => {
      const ch = supabase.channel(`voice:${id}`, { config: { private: true } });
      const read = () => setRosters((prev) => ({ ...prev, [id]: rosterOf(ch.presenceState() as Record<string, Array<{ name?: string }>>) }));
      ch.on('presence', { event: 'sync' }, read).subscribe();
      return ch;
    });
    return () => {
      for (const ch of chans) void supabase.removeChannel(ch);
      setRosters((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.includes(id))));
    };
  }, [key]);
  return rosters;
}
