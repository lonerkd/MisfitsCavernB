// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { encodeScriptTextState, seedScriptText } from './cowriting';
import { useScriptSync } from './sync';

// The words typed while a script is still opening (the stored copy and the server are being read) must survive the open.

const h = vi.hoisted(() => ({
  saved: undefined as unknown,
  server: null as null | { content: string; yjs_state: string | null },
  release: () => {},
  gate: Promise.resolve(),
}));

vi.mock('idb-keyval', () => ({ get: async () => h.saved, set: async () => {} }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1', email: 'sam@x.test' }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('./storage', () => ({ markScriptPending: async () => {}, markScriptSynced: async () => {} }));
vi.mock('@/lib/supabase/client', () => {
  const channel = { on: () => channel, subscribe: () => channel, send: async () => 'ok', track: async () => {}, presenceState: () => ({}) };
  const from = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      single: async () => ({ data: { username: 'sam' } }),
      maybeSingle: async () => { if (table === 'scripts') await h.gate; return { data: h.server, error: null }; },
    };
    return q;
  };
  return { supabase: { from, channel: () => channel, removeChannel: async () => {} } };
});

const stored = (content: string) => {
  const doc = new Y.Doc();
  seedScriptText(doc, content);
  return encodeScriptTextState(doc, content);
};

/** Opens a script whose server read is held, types `typed` over `opened`, then lets the read finish. */
async function typeWhileOpening(opened: string, typed: string) {
  h.gate = new Promise<void>((resolve) => { h.release = resolve; });
  const onRemote = vi.fn();
  const view = renderHook(({ content }) => useScriptSync('s1', content, onRemote), { initialProps: { content: opened } });
  view.rerender({ content: typed });
  h.release();
  await waitFor(() => expect(h.gate).resolves.toBeUndefined());
  await new Promise((r) => setTimeout(r, 50));
  const last = onRemote.mock.calls.at(-1)?.[0] as string | undefined;
  view.unmount();
  return last ?? typed;
}

describe('useScriptSync: typing while a script opens', () => {
  beforeEach(() => { h.saved = undefined; h.server = null; });

  it('keeps the words when this device has a stored copy', async () => {
    h.saved = stored('INT. KITCHEN - DAY\n');
    h.server = { content: 'INT. KITCHEN - DAY\n', yjs_state: null };
    expect(await typeWhileOpening('INT. KITCHEN - DAY\n', 'INT. KITCHEN - DAY\nMaya waits.')).toBe('INT. KITCHEN - DAY\nMaya waits.');
  });

  it('keeps them and a newer stored copy, when the list copy it opened with was stale', async () => {
    h.saved = stored('NEW FIRST LINE\nINT. KITCHEN - DAY\n');
    h.server = { content: 'NEW FIRST LINE\nINT. KITCHEN - DAY\n', yjs_state: null };
    expect(await typeWhileOpening('INT. KITCHEN - DAY\n', 'INT. KITCHEN - DAY\nMaya waits.')).toBe('NEW FIRST LINE\nINT. KITCHEN - DAY\nMaya waits.');
  });

  it('still shows the stored copy when nothing was typed', async () => {
    h.saved = stored('A newer draft.\n');
    h.server = { content: 'A newer draft.\n', yjs_state: null };
    expect(await typeWhileOpening('An old draft.\n', 'An old draft.\n')).toBe('A newer draft.\n');
  });
});

