// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
  },
}));

const setOnline = (on: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on });

describe('saving interface preferences offline', () => {
  beforeEach(() => { vi.resetModules(); rpc.mockReset(); setOnline(true); });
  afterEach(() => setOnline(true));

  it('answers with the held copy and the patch when the save waits on the device', async () => {
    const { loadUiPrefs, saveUiPrefs } = await import('./uiPrefs');
    rpc.mockResolvedValueOnce({ data: { show_all_tools: true, dismissed: ['p:dev'] }, error: null });
    await loadUiPrefs();
    setOnline(false);
    rpc.mockResolvedValueOnce({ data: null, error: null }); // the queued answer: empty
    const heard = vi.fn();
    window.addEventListener('mc:ui-prefs', heard);
    const next = await saveUiPrefs({ seen_tools: ['money'] });
    window.removeEventListener('mc:ui-prefs', heard);
    expect(next.show_all_tools).toBe(true);
    expect(next.dismissed).toEqual(['p:dev']);
    expect(next.seen_tools).toEqual(['money']);
    expect(heard).toHaveBeenCalledTimes(1);
    expect((await loadUiPrefs()).seen_tools).toEqual(['money']);
  });

  it('keeps no copy when nothing was read yet, so no view shows defaults the account does not hold', async () => {
    const { saveUiPrefs } = await import('./uiPrefs');
    setOnline(false);
    rpc.mockResolvedValueOnce({ data: null, error: null });
    const heard = vi.fn();
    window.addEventListener('mc:ui-prefs', heard);
    const next = await saveUiPrefs({ show_all_tools: true });
    window.removeEventListener('mc:ui-prefs', heard);
    expect(next.show_all_tools).toBe(true);
    expect(heard).not.toHaveBeenCalled();
  });

  it('reads the server answer online, as before', async () => {
    const { saveUiPrefs } = await import('./uiPrefs');
    rpc.mockResolvedValueOnce({ data: { show_all_tools: false, seen_tools: ['x'] }, error: null });
    expect((await saveUiPrefs({ seen_tools: ['x'] })).seen_tools).toEqual(['x']);
  });
});
