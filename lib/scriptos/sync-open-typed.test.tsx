// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import * as Y from 'yjs';
import { describe, expect, it, vi } from 'vitest';
import { encodeScriptTextUpdate, SCRIPT_TEXT_FIELD } from './cowriting';
import { useScriptSync } from './sync';

// BACKLOG 3.33: a window that had not finished opening its shared document when its writer typed (offline, on a slow
// load) wrote its words over the stored document wholesale, erasing what a collaborator had saved meanwhile. The
// words typed while opening must meet the stored ones in a three-way merge: both survive.

const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n';
const STORED = (() => {
  const doc = new Y.Doc();
  doc.getText(SCRIPT_TEXT_FIELD).insert(0, BASE);
  doc.getText(SCRIPT_TEXT_FIELD).insert(BASE.indexOf('up.'), 'really ');
  return encodeScriptTextUpdate(doc);
})();

vi.mock('idb-keyval', () => ({ get: async () => undefined, set: async () => {} }));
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
      maybeSingle: async () => ({ data: { content: 'INT. KITCHEN - NIGHT\n\nMAYA\nStill really up.\n', yjs_state: STORED, updated_at: 't0' }, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: [{ id: 's1' }], error: null }),
    };
    return q;
  };
  return { supabase: { from, channel: () => channel, removeChannel: async () => {} } };
});

describe('useScriptSync: words typed while the document opens', () => {
  it('keep the collaborator\'s stored words beside them', async () => {
    const seen: string[] = [];
    const view = renderHook(({ content }) => useScriptSync('s1', content, (c: string) => seen.push(c)), { initialProps: { content: BASE } });
    view.rerender({ content: BASE.replace('Still up.', 'Still up. Still listening') }); // typed before the load finished
    await waitFor(() => expect(seen.length).toBeGreaterThan(0), { timeout: 3000 });
    const last = seen[seen.length - 1];
    expect(last).toContain('really');
    expect(last).toContain('Still listening');
    view.unmount();
  });
});
