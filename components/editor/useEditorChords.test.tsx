// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { useEditorChords } from './useEditorChords';

function setup(over: Record<string, unknown> = {}) {
  const ta = document.createElement('textarea');
  document.body.appendChild(ta);
  const calls = {
    handleSave: vi.fn(), undo: vi.fn(), redo: vi.fn(),
    setShowFindReplace: vi.fn(), setFocusMode: vi.fn(), setShowGoToScene: vi.fn(), setShowFormatMenu: vi.fn(),
    stepScenes: vi.fn(), walkPlaces: vi.fn(),
  };
  const hook = renderHook(() => useEditorChords({
    handleSave: calls.handleSave, setShowFindReplace: calls.setShowFindReplace,
    setFocusMode: calls.setFocusMode, setShowGoToScene: calls.setShowGoToScene, setShowFormatMenu: calls.setShowFormatMenu,
    showFindReplace: false, showFormatMenu: false, showGoToScene: false, focusMode: false,
    undo: calls.undo, redo: calls.redo, stepScenes: calls.stepScenes, walkPlaces: calls.walkPlaces,
    textareaRef: { current: ta }, ...over,
  } as never));
  return { ta, calls, hook };
}
const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });

afterEach(() => { cleanup(); document.body.innerHTML = ''; });

describe('useEditorChords', () => {
  it('ctrl+S saves and prevents the browser dialog', () => {
    const { calls } = setup();
    const e = key({ key: 's', ctrlKey: true });
    window.dispatchEvent(e);
    expect(calls.handleSave).toHaveBeenCalledTimes(1);
    expect(e.defaultPrevented).toBe(true);
  });

  it('ctrl+F toggles find; ctrl/cmd+arrows step scenes', () => {
    const { calls } = setup();
    window.dispatchEvent(key({ key: 'f', ctrlKey: true }));
    expect(calls.setShowFindReplace).toHaveBeenCalledWith(expect.any(Function));
    window.dispatchEvent(key({ key: 'ArrowDown', ctrlKey: true }));
    expect(calls.stepScenes).toHaveBeenCalledWith(1);
    window.dispatchEvent(key({ key: 'ArrowUp', metaKey: true }));
    expect(calls.stepScenes).toHaveBeenCalledWith(-1);
  });

  it('escape puts away only what is open', () => {
    const { calls } = setup({ showFindReplace: true, focusMode: true });
    window.dispatchEvent(key({ key: 'Escape' }));
    expect(calls.setFocusMode).toHaveBeenCalledWith(false);
    expect(calls.setShowFindReplace).toHaveBeenCalledWith(false);
    expect(calls.setShowGoToScene).not.toHaveBeenCalled();
    expect(calls.setShowFormatMenu).not.toHaveBeenCalled();
  });

  it('ctrl+Z undoes only while writing in the script box', () => {
    const { ta, calls } = setup();
    window.dispatchEvent(key({ key: 'z', ctrlKey: true }));
    expect(calls.undo).not.toHaveBeenCalled();
    ta.focus();
    window.dispatchEvent(key({ key: 'z', ctrlKey: true }));
    expect(calls.undo).toHaveBeenCalledTimes(1);
  });

  it('alt+arrows walk the jump history while writing, and do not step scenes', () => {
    const { ta, calls } = setup();
    ta.focus();
    window.dispatchEvent(key({ key: 'ArrowRight', altKey: true }));
    expect(calls.walkPlaces).toHaveBeenCalledWith(1);
    window.dispatchEvent(key({ key: 'ArrowLeft', altKey: true }));
    expect(calls.walkPlaces).toHaveBeenCalledWith(-1);
    expect(calls.stepScenes).not.toHaveBeenCalled();
  });
});
