// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { parseScript } from '@/lib/scriptos/parser';
import { useScriptNavigation, type EditorView } from './useScriptNavigation';

const text = 'INT. KITCHEN - NIGHT\n\nTea.\n\nEXT. ROOF - DAY\n\nWind.\n';
const parsed = parseScript(text, 'screenplay');
const scenesList = parsed.lines.filter((l) => l.type === 'slug');

function setup(view: EditorView, cursorLine = 0) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  document.body.appendChild(textarea);
  const setCursorLine = vi.fn();
  const setActiveView = vi.fn();
  const hook = renderHook(({ line }) => useScriptNavigation({
    content: text, parsedScenes: parsed.scenes, scenesList, cursorLine: line, setCursorLine, activeView: view, setActiveView,
    textareaRef: { current: textarea }, highlightRef: { current: null },
  }), { initialProps: { line: cursorLine } });
  return { ...hook, textarea, setCursorLine, setActiveView };
}

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('useScriptNavigation', () => {
  it('in Write, a scene jump puts the caret on its heading', () => {
    vi.useFakeTimers();
    const { result, textarea, setCursorLine } = setup('write');
    act(() => result.current.jumpToScene(1));
    act(() => { vi.advanceTimersByTime(60); });
    expect(textarea.selectionStart).toBe(text.indexOf('EXT. ROOF'));
    expect(setCursorLine).toHaveBeenLastCalledWith(4);
  });
  it('from the board, a line jump opens Write first', () => {
    vi.useFakeTimers();
    const { result, textarea, setActiveView } = setup('board');
    act(() => result.current.jumpToLine(2));
    expect(setActiveView).toHaveBeenCalledWith('write');
    act(() => { vi.advanceTimersByTime(60); });
    expect(textarea.selectionStart).toBe(text.indexOf('Tea.'));
  });
  it('in Preview, a jump scrolls the page and stays in Preview', () => {
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { f(0); return 0; });
    const { result, setCursorLine, setActiveView } = setup('preview');
    act(() => result.current.jumpToScene(1));
    expect(setCursorLine).toHaveBeenCalledWith(parsed.scenes[1].startIndex);
    expect(setActiveView).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it('Alt + ← walks back to where the caret was before a jump', () => {
    vi.useFakeTimers();
    const { result, rerender, setCursorLine } = setup('write', 2);
    act(() => result.current.jumpToLine(6));
    act(() => { vi.advanceTimersByTime(60); });
    rerender({ line: 6 });
    act(() => result.current.walkHistory(-1));
    act(() => { vi.advanceTimersByTime(60); });
    expect(setCursorLine).toHaveBeenLastCalledWith(2);
  });
});
