// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useEditorJumps } from './useEditorJumps';

const TEXT = 'INT. KITCHEN - DAY\n\nMaya waits.\n\nEXT. ROOF - NIGHT\n\nJonah looks out.\n';
const headings = [{ type: 'slug', text: 'INT. KITCHEN - DAY' }, { type: 'slug', text: 'EXT. ROOF - NIGHT' }] as never;
const scenes = [{ startIndex: 0 }, { startIndex: 4 }];

function setup(view: 'write' | 'preview') {
  const textarea = document.createElement('textarea');
  textarea.value = TEXT;
  document.body.appendChild(textarea);
  return {
    textarea,
    ...renderHook(() => {
      const [activeView, setActiveView] = useState<'write' | 'preview' | 'board' | 'outline'>(view);
      const [cursorLine, setCursorLine] = useState(0);
      const jumps = useEditorJumps({
        content: TEXT, scenesList: headings, parsedScenes: scenes, activeView, setActiveView, cursorLine, setCursorLine,
        textareaRef: { current: textarea }, highlightRef: { current: null },
      });
      return { ...jumps, activeView, cursorLine };
    }),
  };
}

beforeEach(() => { vi.useFakeTimers(); Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { vi.useRealTimers(); cleanup(); document.body.innerHTML = ''; });

describe('useEditorJumps', () => {
  it('a jump to a scene in Write puts the caret on its heading', () => {
    const { result, textarea } = setup('write');
    act(() => result.current.jumpToScene(1));
    act(() => { vi.advanceTimersByTime(100); });
    expect(textarea.selectionStart).toBe(TEXT.indexOf('EXT. ROOF'));
    expect(result.current.cursorLine).toBe(4);
  });

  it('a jump from Preview stays in Preview and only moves the line', () => {
    const { result } = setup('preview');
    act(() => result.current.jumpToLine(4));
    expect(result.current.activeView).toBe('preview');
    expect(result.current.cursorLine).toBe(4);
  });

  it('a jump from another view opens Write', () => {
    const { result } = setup('write');
    act(() => result.current.jumpToLine(2));
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current.activeView).toBe('write');
  });

  it('walking back returns to where the last jump left, and says false when there is nowhere to go', () => {
    const { result, textarea } = setup('write');
    expect(result.current.walkHistory(-1)).toBe(false);
    act(() => result.current.jumpToLine(4));
    act(() => { vi.advanceTimersByTime(100); });
    let went = false;
    act(() => { went = result.current.walkHistory(-1); });
    act(() => { vi.advanceTimersByTime(100); });
    expect(went).toBe(true);
    expect(result.current.cursorLine).toBe(0);
    expect(textarea.selectionStart).toBe(0);
  });
});
