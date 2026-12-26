// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useScriptSelection } from './useScriptSelection';

describe('useScriptSelection', () => {
  it('starts with the completion menu closed and empty', () => {
    const { result } = renderHook(() => useScriptSelection());
    const s = result.current;
    expect([s.showAutocomplete, s.autocompleteItems, s.autocompleteIdx]).toEqual([false, [], 0]);
    expect([s.cursorPos, s.completionRange]).toEqual([{ top: 0, left: 0 }, { start: 0, end: 0 }]);
  });
  it('holds an open menu and steps the lit choice from the one before', () => {
    const { result } = renderHook(() => useScriptSelection());
    act(() => {
      result.current.setAutocompleteItems(['MAYA', 'LUIS']);
      result.current.setCompletionRange({ start: 4, end: 6 });
      result.current.setShowAutocomplete(true);
    });
    act(() => { result.current.setAutocompleteIdx((i) => (i + 1) % 2); });
    expect([result.current.showAutocomplete, result.current.autocompleteIdx, result.current.completionRange]).toEqual([true, 1, { start: 4, end: 6 }]);
  });
});
