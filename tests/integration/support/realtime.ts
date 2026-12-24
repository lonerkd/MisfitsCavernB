import type { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Subscribes and resolves once database changes will reach the channel. SUBSCRIBED only means the socket joined it:
 * the postgres_changes listener is live when Realtime sends its "ok" system message, on a cold stack seconds later,
 * and a row written in between is never delivered.
 */
export function subscribeListening(channel: RealtimeChannel, what: string, ms = 20_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`realtime: no postgres_changes ack for ${what}`)), ms);
    channel.on('system', {}, (msg: { extension?: string; status?: string; message?: string }) => {
      if (msg.extension !== 'postgres_changes') return;
      clearTimeout(timer);
      if (msg.status === 'ok') resolve();
      else reject(new Error(`realtime: ${msg.message ?? 'subscription failed'}`));
    });
    channel.subscribe((status, err) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timer); reject(err ?? new Error(status)); }
    });
  });
}
