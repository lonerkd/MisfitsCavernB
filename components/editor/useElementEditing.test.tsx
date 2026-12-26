// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useElementEditing } from './useElementEditing';

function setup(content: string, caret = 0) {
  const ta = document.createElement('textarea');
  ta.value = content;
  document.body.appendChild(ta);
  ta.setSelectionRange(caret, caret);
  const setContent = vi.fn();
  const toast = vi.fn();
  const setCursorLine = vi.fn();
  const hook = renderHook(() => useElementEditing({
    textareaRef: { current: ta }, caretAfterEditRef: { current: null }, content, setContent, setCursorLine,
    lines: [], stashRows: [], scriptTitle: 'T', sceneHeading: undefined, stopUndoCapturing: vi.fn(), toast,
  }));
  return { ta, setContent, toast, setCursorLine, hook };
}

describe('useElementEditing', () => {
  it('says so when there is nothing to normalize', () => {
    const { hook, toast, setContent } = setup('   ');
    act(() => hook.result.current.handleNormalize());
    expect(toast).toHaveBeenCalledWith('Nothing to format yet.', 'info');
    expect(setContent).not.toHaveBeenCalled();
  });

  it('asks for a character name before toggling dual dialogue', () => {
    const { hook, toast, setContent } = setup('Just an action line.', 3);
    act(() => hook.result.current.toggleDualDialogue());
    expect(toast).toHaveBeenCalledWith('Put the cursor on a character name to toggle dual dialogue', 'info');
    expect(setContent).not.toHaveBeenCalled();
  });

  it('starts a scene heading with insertElement and moves the caret there', () => {
    vi.useFakeTimers();
    const { hook, setContent, ta } = setup('', 0);
    act(() => hook.result.current.insertElement('scene'));
    expect(setContent).toHaveBeenCalledTimes(1);
    const next = setContent.mock.calls[0][0] as string;
    expect(next).toMatch(/INT\./);
    act(() => { vi.advanceTimersByTime(5); });
    expect(document.activeElement).toBe(ta);
    vi.useRealTimers();
  });

  it('returns false from expandAt when the word names no snippet', () => {
    const { hook, ta } = setup('hello ;nope', 11);
    expect(hook.result.current.expandAt(ta, 'hello ;nope', 11)).toBe(false);
  });
});
