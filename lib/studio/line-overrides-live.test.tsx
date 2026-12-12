// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

// A Realtime channel that records its handlers, and a table read that returns two overrides with their ids.
const handlers: Array<(payload: unknown) => void> = [];
vi.mock('@/lib/supabase/client', () => {
  const channel = () => {
    const ch = {
      on: (_kind: string, _filter: unknown, cb: (payload: unknown) => void) => { handlers.push(cb); return ch; },
      subscribe: () => ch,
    };
    return ch;
  };
  const rows = [
    { id: 'o1', line_index: 4, forced_type: 'action', line_text: 'A' },
    { id: 'o2', line_index: 9, forced_type: 'character', line_text: 'B' },
  ];
  const query = { select: () => query, eq: () => query, order: async () => ({ data: rows, error: null }) };
  return { supabase: { channel, removeChannel: vi.fn(), from: () => query } };
});

import { useLineOverrides } from './index';

afterEach(cleanup);

describe('useLineOverrides (BACKLOG 3.65)', () => {
  it('drops an override when Realtime deletes it, though the payload names only its id', async () => {
    const { result } = renderHook(() => useLineOverrides('script-1'));
    await waitFor(() => expect(result.current.rows).toHaveLength(2));
    act(() => handlers.at(-1)!({ eventType: 'DELETE', old: { id: 'o1' } }));
    expect(result.current.rows.map((r) => r.line_index)).toEqual([9]);
  });
});
