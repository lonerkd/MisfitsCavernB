// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { YJS_SYNC_EVENT, YJS_UPDATE_EVENT } from './cowriting';
import { useScriptSync } from './sync';

// BACKLOG 3.33: a broadcast the channel refuses ("error", "timed out") used to vanish without a trace: the gate
// only owed a resync for sends it held itself, so two windows could stay apart, both saying Synced, until someone
// typed again. A refused send now owes the same one full-state resync a held send does.

const h = vi.hoisted(() => ({
  status: 'ok' as string,
  sends: [] as { event: string; status: string }[],
}));

vi.mock('idb-keyval', () => ({ get: async () => undefined, set: async () => {} }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1', email: 'sam@x.test' }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('./storage', () => ({ markScriptPending: async () => {}, markScriptSynced: async () => {} }));
vi.mock('@/lib/supabase/client', () => {
  const channel = {
    on: () => channel,
    subscribe: (cb: (s: string) => void) => { setTimeout(() => cb('SUBSCRIBED'), 0); return channel; },
    send: async (msg: { event: string }) => { h.sends.push({ event: msg.event, status: h.status }); return h.status; },
    track: async () => {},
    presenceState: () => ({}),
  };
  const from = () => {
    const q: Record<string, unknown> = {
      select: () => q,
      eq: () => q,
      is: () => q,
      update: () => q,
      single: async () => ({ data: { username: 'sam' } }),
      maybeSingle: async () => ({ data: { content: 'A\n', yjs_state: null, updated_at: 't0' }, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: [{ id: 's1' }], error: null }),
    };
    return q;
  };
  return { supabase: { from, channel: () => channel, removeChannel: async () => {} } };
});

describe('useScriptSync: a refused broadcast', () => {
  beforeEach(() => { h.status = 'ok'; h.sends = []; });

  it('owes one full-state resync, sent once the channel answers again', async () => {
    const onRemote = vi.fn();
    const view = renderHook(({ content }) => useScriptSync('s1', content, onRemote), { initialProps: { content: 'A\n' } });
    await waitFor(() => expect(h.sends.some((s) => s.event === YJS_SYNC_EVENT)).toBe(true), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 100));

    h.status = 'error';
    h.sends = [];
    view.rerender({ content: 'A\nMaya waits.' });
    await waitFor(() => expect(h.sends.some((s) => s.event === YJS_UPDATE_EVENT && s.status === 'error')).toBe(true), { timeout: 3000 });

    h.status = 'ok';
    await waitFor(() => expect(h.sends.some((s) => s.event === YJS_SYNC_EVENT && s.status === 'ok')).toBe(true), { timeout: 4000 });
    view.unmount();
  });
});
