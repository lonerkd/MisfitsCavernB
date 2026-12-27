// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEditorTyping } from './useEditorTyping';

function setup(over: Record<string, unknown> = {}) {
  const ta = document.createElement('textarea');
  document.body.appendChild(ta);
  const calls = {
    setContent: vi.fn(), setShowAutocomplete: vi.fn(), setAutocompleteIdx: vi.fn(), setAutocompleteItems: vi.fn(),
    setCompletionRange: vi.fn(), setCursorPos: vi.fn(), setCursorLine: vi.fn(), broadcastCursor: vi.fn(),
    add: vi.fn(), onType: vi.fn(), toast: vi.fn(),
  };
  const hook = renderHook(() => useEditorTyping({
    textareaRef: { current: ta }, tabLeavesScriptRef: { current: false },
    multi: { active: false, onKeyDown: () => false, ranges: [] } as never,
    multiSuggestRef: { current: () => {} }, multiTabRef: { current: () => null },
    content: '', setContent: calls.setContent, lines: [], scenesList: [], stash: { rows: [] } as never, currentScript: null,
    showAutocomplete: false, setShowAutocomplete: calls.setShowAutocomplete, autocompleteItems: ['A', 'B'],
    setAutocompleteItems: calls.setAutocompleteItems, autocompleteIdx: 0, setAutocompleteIdx: calls.setAutocompleteIdx,
    completionRange: { start: 0, end: 0 }, setCompletionRange: calls.setCompletionRange, setCursorPos: calls.setCursorPos,
    setCursorLine: calls.setCursorLine, placeCaret: vi.fn(), expandAt: () => false, cycleElement: vi.fn(),
    stopUndoCapturing: vi.fn(), broadcastCursor: calls.broadcastCursor,
    writing: { add: calls.add } as never, sprint: { onType: calls.onType } as never, toast: calls.toast, ...over,
  }));
  return { hook, calls, ta };
}

describe('useEditorTyping', () => {
  it('the copy editor counts typed words, sets the text and closes the suggestion list', () => {
    const { hook, calls } = setup();
    hook.result.current.handleCopyChange('two words');
    expect(calls.add).toHaveBeenCalledWith(2);
    expect(calls.onType).toHaveBeenCalledWith(2);
    expect(calls.setContent).toHaveBeenCalledWith('two words');
    expect(calls.setShowAutocomplete).toHaveBeenCalledWith(false);
  });

  it('the Write change handler sets the text, the caret line and broadcasts the caret', () => {
    const { hook, calls, ta } = setup();
    ta.value = 'hello';
    ta.setSelectionRange(5, 5);
    hook.result.current.handleEditorChange({ target: ta } as never);
    expect(calls.setContent).toHaveBeenCalledWith('hello');
    expect(calls.setCursorLine).toHaveBeenCalledWith(0);
    expect(calls.broadcastCursor).toHaveBeenCalledWith(5);
  });

  it('with the list open, ArrowDown steps the selection and Escape closes it', () => {
    const { hook, calls } = setup({ showAutocomplete: true });
    const key = (k: string) => ({ key: k, preventDefault: vi.fn(), altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, code: '' }) as never;
    hook.result.current.handleEditorKeyDown(key('ArrowDown'));
    expect(calls.setAutocompleteIdx).toHaveBeenCalledTimes(1);
    hook.result.current.handleEditorKeyDown(key('Escape'));
    expect(calls.setShowAutocomplete).toHaveBeenCalledWith(false);
  });
});
