// @vitest-environment jsdom
// The theme is never saved over the account by something older: not by a late response, not by a failed read.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const db = vi.hoisted(() => ({ rpc: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: db.rpc,
    auth: {
      getSession: async () => ({ data: { session: {} } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
}));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: db.toast }) }));

const ok = (theme: unknown) => ({ data: { theme }, error: null });
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const saves = () => db.rpc.mock.calls.filter((c) => c[0] === 'set_my_ui_prefs').map((c) => c[1].p_patch.theme);

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); db.rpc.mockReset(); db.toast.mockReset(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('saving the theme', () => {
  it('saves only the last of quick choices, and an older response does not bring the older theme back', async () => {
    const prefs = await import('@/lib/os/uiPrefs');
    const answers: Array<(v: unknown) => void> = [];
    db.rpc.mockImplementation(() => new Promise((r) => answers.push(r)));
    prefs.saveTheme({ id: 'paper' }, () => {});
    prefs.saveTheme({ id: 'slate' }, () => {});
    await act(async () => { await vi.advanceTimersByTimeAsync(prefs.THEME_SAVE_DELAY); });
    expect(saves()).toEqual([{ id: 'slate' }]);
    // A newer choice while that save is still on its way.
    prefs.saveTheme({ id: 'lagoon' }, () => {});
    const seen: unknown[] = [];
    const on = (e: Event) => seen.push((e as CustomEvent).detail.theme);
    window.addEventListener('mc:ui-prefs', on);
    answers[0](ok({ id: 'slate' }));
    await flush();
    window.removeEventListener('mc:ui-prefs', on);
    expect(seen).toEqual([{ id: 'lagoon' }]);
  });

  it('a later successful read reaches a view whose own read failed, without undoing a newer local choice', async () => {
    const prefs = await import('@/lib/os/uiPrefs');
    const { renderHook } = await import('@testing-library/react');
    db.rpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    const first = renderHook(() => prefs.useUiPrefs());
    await flush();
    expect(first.result.current.failed).toBe(true);
    db.rpc.mockResolvedValue(ok({ id: 'slate' }));
    await act(async () => { await prefs.loadUiPrefs(); });
    expect(first.result.current.failed).toBe(false);
    expect(first.result.current.prefs.theme).toEqual({ id: 'slate' });
    prefs.holdTheme({ id: 'paper' });
    prefs.resetUiPrefs();
    await act(async () => { await prefs.loadUiPrefs(); });
    expect(first.result.current.prefs.theme).toEqual({ id: 'paper' });
  });

  it('after a failed read: says once that it stays on this device, and saves nothing', async () => {
    const { ThemePicker } = await import('./ThemePicker');
    db.rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    render(<ThemePicker signedIn />);
    await flush();
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('switch'));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(saves()).toEqual([]);
    expect(db.toast).toHaveBeenCalledTimes(1);
    expect(db.toast.mock.calls[0][0]).toContain('not saved to your account');
    expect(db.toast.mock.calls[0][0]).not.toMatch(/reload/i);
  });
});
