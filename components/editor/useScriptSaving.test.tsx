// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { StoredScript } from '@/lib/scriptos/storage';

const { saveScript } = vi.hoisted(() => ({ saveScript: vi.fn() }));
vi.mock('@/lib/scriptos/storage', () => ({ saveScript }));

import { useScriptSaving } from './useScriptSaving';

const script = { id: 's1', title: 'Test Script', content: 'x' } as StoredScript;

function setup(content = 'hello') {
  const toast = vi.fn();
  const toastRef = { current: toast };
  const setCurrentScript = vi.fn();
  const utils = renderHook(
    (props: { content: string }) => useScriptSaving({ currentScript: script, content: props.content, setCurrentScript, toast, toastRef }),
    { initialProps: { content } },
  );
  return { ...utils, toast, setCurrentScript };
}

beforeEach(() => { vi.useFakeTimers(); saveScript.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe('useScriptSaving', () => {
  it('autosaves the current content after the debounce', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'hello', syncPending: false });
    const { result } = setup();
    expect(saveScript).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(saveScript).toHaveBeenCalledWith({ id: 's1', title: 'Test Script', content: 'hello' });
    expect(result.current.saving).toBe(false);
    expect(result.current.syncPending).toBe(false);
  });

  it('does not write back a script that was only opened', async () => {
    saveScript.mockResolvedValue(script);
    setup('x'); // the content the script opened with
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(saveScript).not.toHaveBeenCalled();
  });

  it('saves once per change, not again for the same text, and again when it goes back', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'hello' });
    const { rerender } = setup('x');
    rerender({ content: 'hello' });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(saveScript).toHaveBeenCalledTimes(1);
    rerender({ content: 'hello' });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(saveScript).toHaveBeenCalledTimes(1);
    rerender({ content: 'x' }); // back to the opened text is still a change from what was saved
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(saveScript).toHaveBeenCalledTimes(2);
  });

  it('marks the save as on-device only and warns once until a save lands', async () => {
    saveScript.mockResolvedValue({ ...script, syncPending: true });
    const { result, rerender, toast } = setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(result.current.syncPending).toBe(true);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('saved on this device'), 'error');

    rerender({ content: 'hello again' });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(toast).toHaveBeenCalledTimes(1);

    saveScript.mockResolvedValue({ ...script, syncPending: false });
    rerender({ content: 'third draft' });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(result.current.syncPending).toBe(false);
  });

  it('Save now stores the saved script and toasts success', async () => {
    const saved = { ...script, content: 'hello' };
    saveScript.mockResolvedValue(saved);
    const { result, setCurrentScript, toast } = setup();
    await act(async () => { await result.current.handleSave(); });
    expect(setCurrentScript).toHaveBeenCalledWith(saved);
    expect(toast).toHaveBeenCalledWith('Screenplay saved to cloud.', 'success');
    expect(result.current.saving).toBe(false);
  });

  it('Save now with nothing saved says the writer looks signed out', async () => {
    saveScript.mockResolvedValue(null);
    const { result, toast } = setup();
    await act(async () => { await result.current.handleSave(); });
    expect(toast).toHaveBeenCalledWith('Could not save — you appear to be signed out.', 'error');
  });

  it('flushSave writes the last keystrokes immediately, before a switch (the 2s loss window)', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'typed just now', syncPending: false });
    const { result } = setup('typed just now');
    // No debounce wait: switching now must not lose the edit.
    let flushed: string | undefined;
    await act(async () => { flushed = await result.current.flushSave(); });
    expect(saveScript).toHaveBeenCalledWith({ id: 's1', title: 'Test Script', content: 'typed just now' });
    expect(flushed).toBe('saved');
    // A second flush with nothing new does not save again.
    await act(async () => { await result.current.flushSave(); });
    expect(saveScript).toHaveBeenCalledTimes(1);
  });

  it('flushSave reports a device-only save so the caller can switch anyway', async () => {
    saveScript.mockResolvedValue({ ...script, syncPending: true });
    const { result } = setup('offline words');
    let flushed: string | undefined;
    await act(async () => { flushed = await result.current.flushSave(); });
    expect(flushed).toBe('device');
    expect(result.current.syncPending).toBe(true);
  });
});

describe('flushSave (flush-before-switch, Dec 12 2026)', () => {
  it('saves the pending text immediately and cancels the debounce', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'hello', syncPending: false });
    const { result } = setup();
    let flushed: string | undefined;
    await act(async () => { flushed = await result.current.flushSave(); });
    expect(flushed).toBe('saved');
    expect(saveScript).toHaveBeenCalledTimes(1);
    expect(saveScript).toHaveBeenCalledWith({ id: 's1', title: 'Test Script', content: 'hello' });
    // The cancelled timer does not save a second time.
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(saveScript).toHaveBeenCalledTimes(1);
  });

  it('a second flush with nothing new does not save again', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'hello', syncPending: false });
    const { result } = setup();
    await act(async () => { await result.current.flushSave(); });
    await act(async () => { await result.current.flushSave(); });
    expect(saveScript).toHaveBeenCalledTimes(1);
  });

  it('reports device-only and failed so the switch gate can decide', async () => {
    saveScript.mockResolvedValue({ ...script, syncPending: true });
    const { result, rerender } = setup();
    let flushed: string | undefined;
    await act(async () => { flushed = await result.current.flushSave(); });
    expect(flushed).toBe('device');

    saveScript.mockResolvedValue(null);
    rerender({ content: 'newer words' });
    await act(async () => { flushed = await result.current.flushSave(); });
    expect(flushed).toBe('failed');
  });

  it('leaving the editor flushes instead of dropping the pending debounce', async () => {
    saveScript.mockResolvedValue({ ...script, content: 'hello', syncPending: false });
    const { unmount } = setup();
    unmount();
    expect(saveScript).toHaveBeenCalledWith({ id: 's1', title: 'Test Script', content: 'hello' });
  });
});
