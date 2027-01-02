'use client';

// One Realtime channel for every list that reads the same table at the same scope and filter (3.76).
// Every list used to open its own channel, so a screen with several lists of one project's rows cost the
// database one change poller each. Lists now lease the shared channel: the first opens it, the last to let
// go closes it, and each list still hears every change and every (re)connect.

import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';

type Payload = RealtimePostgresChangesPayload<Record<string, unknown>>;

interface Listener {
  onChange: (payload: Payload) => void;
  /** The channel is (re)connected: reload, so nothing between the two is lost. */
  onSubscribed: () => void;
}

interface Shared {
  channel: RealtimeChannel;
  listeners: Set<Listener>;
}

const shared = new Map<string, Shared>();

/** Lease the channel for this table, scope and filter; call the returned function to let it go. */
export function leaseLiveChannel(table: string, scope: string, filter: string, listener: Listener): () => void {
  const key = `${table}|${scope}|${filter}`;
  let entry = shared.get(key);
  if (!entry) {
    const listeners = new Set<Listener>();
    const fan = (payload: Payload) => listeners.forEach((l) => l.onChange(payload));
    const channel = supabase
      .channel(`live:${table}:${scope}:${Math.random().toString(36).slice(2)}`, { config: { private: true } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter }, fan)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter }, fan)
      // DELETE events carry only the primary key, so they can't be filtered by project; removing an unknown key is a no-op.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, fan)
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') listeners.forEach((l) => l.onSubscribed());
      });
    entry = { channel, listeners };
    shared.set(key, entry);
  }
  entry.listeners.add(listener);
  const mine = entry;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    mine.listeners.delete(listener);
    if (mine.listeners.size === 0) {
      if (shared.get(key) === mine) shared.delete(key);
      void supabase.removeChannel(mine.channel);
    }
  };
}
