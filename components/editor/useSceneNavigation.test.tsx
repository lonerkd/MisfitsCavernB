// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSceneNavigation } from './useSceneNavigation';

const content = 'INT. A - DAY\n\nHi.\n\nINT. B - DAY\n\nYo.';
const scenesList = [
  { type: 'scene-heading', text: 'INT. A - DAY' },
  { type: 'scene-heading', text: 'INT. B - DAY' },
] as never;

function setup(over: Record<string, unknown> = {}) {
  const ta = document.createElement('textarea');
  ta.value = content;
  document.body.appendChild(ta);
  const setCursorLine = vi.fn();
  const setActiveView = vi.fn();
  const hook = renderHook((p: Record<string, unknown>) => useSceneNavigation({
    textareaRef: { current: ta }, highlightRef: { current: null }, content, scenesList,
    parsedScenes: [{ startIndex: 0 }, { startIndex: 4 }], currentSceneIdx: 0, cursorLine: 0,
    setCursorLine, setActiveView, activeView: 'write', ...p,
  } as never), { initialProps: over });
  return { ta, setCursorLine, setActiveView, hook };
}

describe('useSceneNavigation', () => {
  it('jumps the caret to a scene heading and reports its line', async () => {
    vi.useFakeTimers();
    const { ta, setCursorLine, hook } = setup();
    act(() => hook.result.current.jumpToScene(1));
    act(() => { vi.advanceTimersByTime(100); });
    expect(ta.selectionStart).toBe(content.indexOf('INT. B'));
    expect(setCursorLine).toHaveBeenCalledWith(4);
    vi.useRealTimers();
  });

  it('steps to the next scene and walks back through remembered places', () => {
    vi.useFakeTimers();
    const { ta, hook } = setup();
    act(() => hook.result.current.stepToScene(1));
    act(() => { vi.advanceTimersByTime(100); });
    expect(ta.selectionStart).toBe(content.indexOf('INT. B'));
    act(() => hook.result.current.walkHistory(-1));
    act(() => { vi.advanceTimersByTime(100); });
    expect(ta.selectionStart).toBe(0);
    vi.useRealTimers();
  });
});
