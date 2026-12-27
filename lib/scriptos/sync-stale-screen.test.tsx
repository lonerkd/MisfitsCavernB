// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useScriptSync } from './sync';

// BACKLOG 3.33: with no stored shared document, the window seeds it from the script's text column. A screen that is an
// older copy (a collaborator wrote to the column alone) must not be written over the column's words, unless this
// device holds words the server has not seen.

const SCREEN = 'A\n';
const COLUMN = 'A\nMaya waits. (written by a collaborator while no editor was open)\n';

const h = vi.hoisted(() => ({ pending: false }));
vi.mock('idb-keyval', () => ({ get: async (key: string) => (h.pending && key.startsWith('script_') ? { syncPending: true } : undefined), set: async () => {} }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1', email: 'jor@x.test' }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('./storage', () => ({ markScriptPending: async () => {}, markScriptSynced: async () => {} }));
vi.mock('@/lib/supabase/client', () => {
  const channel = {
    on: () => channel,
    subscribe: (cb: (s: string) => void) => { setTimeout(() => cb('SUBSCRIBED'), 0); return channel; },
    send: async () => 'ok',
    track: async () => {},
    presenceState: () => ({}),
  };
  const from = () => {
    const q: Record<string, unknown> = {
      select: () => q, eq: () => q, is: () => q, update: () => q,
      single: async () => ({ data: { username: 'jor' } }),
      maybeSingle: async () => ({ data: { content: COLUMN, yjs_state: null, updated_at: 't0' }, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: [{ id: 's1' }], error: null }),
    };
    return q;
  };
  return { supabase: { from, channel: () => channel, removeChannel: async () => {} } };
});

describe('useScriptSync: opening with no stored shared document', () => {
  it('keeps the column\'s newer words when the screen is only an older copy', async () => {
    h.pending = false;
    const seen: string[] = [];
    const view = renderHook(({ content }) => useScriptSync('s1', content, (c: string) => seen.push(c)), { initialProps: { content: SCREEN } });
    await waitFor(() => expect(seen.length).toBeGreaterThan(0), { timeout: 3000 });
    expect(seen[seen.length - 1]).toContain('written by a collaborator');
    view.unmount();
  });

  it('keeps both sides when the older copy is waiting to sync: the device\'s words and the column\'s', async () => {
    h.pending = true;
    const seen: string[] = [];
    const device = 'A\nMaya checks the door. (typed offline)\n';
    const view = renderHook(({ content }) => useScriptSync('s1', content, (c: string) => seen.push(c)), { initialProps: { content: device } });
    await waitFor(() => expect(seen.length).toBeGreaterThan(0), { timeout: 3000 });
    const last = seen[seen.length - 1];
    expect(last).toContain('written by a collaborator');
    expect(last).toContain('typed offline');
    view.unmount();
  });
});
