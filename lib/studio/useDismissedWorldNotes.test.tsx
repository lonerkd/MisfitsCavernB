// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { readDismissed, writeDismissed } from '@/lib/scriptos/warning-dismissals';
import { useDismissedWorldNotes, worldNeedId } from './useDismissedWorldNotes';

// The account's copy is brain_decisions; its wrapper is faked here (the real table and its rules are the integration tests').
const store = vi.hoisted(() => new Map<string, string>());
const fail = vi.hoisted(() => ({ save: false }));
vi.mock('@/lib/supabase/brain-decisions', () => ({
  listMyBrainDecisions: async () => [...store].map(([need_id, decision]) => ({ need_id, decision, reason: null, created_at: '', updated_at: '' })),
  recordBrainDecision: async (_p: string, need: string, _u: string, decision: string) => { if (fail.save) throw new Error('refused'); store.set(need, decision); },
  clearBrainDecision: async (_p: string, need: string) => { store.delete(need); },
}));

const onError = vi.fn();
const open = () => renderHook(() => useDismissedWorldNotes('p1', 'me', onError));
beforeEach(() => { store.clear(); fail.save = false; onError.mockClear(); localStorage.clear(); });
afterEach(cleanup);

describe('dismissed World notes', () => {
  it('are saved to the account, so another device sees them, and can be shown again', async () => {
    const first = open();
    await waitFor(() => expect(first.result.current.loaded).toBe(true));
    await act(async () => { first.result.current.dismiss('no-cost:dock'); });
    expect(store.get('world:no-cost:dock')).toBe('dismissed');
    localStorage.clear();
    const second = open();
    await waitFor(() => expect(second.result.current.ids.has('no-cost:dock')).toBe(true));
    await act(async () => { second.result.current.restore('no-cost:dock'); });
    expect(store.size).toBe(0);
  });

  it("moves what this device had dismissed to the account, once", async () => {
    writeDismissed('world:p1', new Set(['many-days:dock']));
    const h = open();
    await waitFor(() => expect(store.get('world:many-days:dock')).toBe('dismissed'));
    await waitFor(() => expect(readDismissed('world:p1').size).toBe(0));
    expect(h.result.current.ids.has('many-days:dock')).toBe(true);
  });

  it('says so and shows the note again when the save fails', async () => {
    const h = open();
    await waitFor(() => expect(h.result.current.loaded).toBe(true));
    fail.save = true;
    await act(async () => { h.result.current.dismiss('no-cost:dock'); });
    expect(h.result.current.ids.has('no-cost:dock')).toBe(false);
    expect(onError).toHaveBeenCalled();
  });

  it('keeps a long note id within the column, and two different ones apart', () => {
    const a = worldNeedId(`spelling:${'a'.repeat(200)}`);
    const b = worldNeedId(`spelling:${'a'.repeat(199)}b`);
    expect(a.length).toBeLessThanOrEqual(160);
    expect(a).not.toBe(b);
  });
});
