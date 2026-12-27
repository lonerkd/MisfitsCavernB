// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/split/pane', () => ({ postToSplit: vi.fn(), useSplitMessages: vi.fn() }));
import { useEditorAddress } from './useEditorAddress';

function setup(query: Record<string, string>, over: Record<string, unknown> = {}) {
  const calls = { jumpToScene: vi.fn(), jumpToLine: vi.fn(), setRightPanel: vi.fn(), setSheet: vi.fn(), setShowRightSidebar: vi.fn(), startTableRead: vi.fn() };
  const hook = renderHook(() => useEditorAddress({
    addressParams: { get: (k: string) => query[k] ?? null }, currentScriptId: 's1', sceneIds: ['a', 'b'], currentSceneIdx: 0,
    parsedScenes: [{ startIndex: 0 }, { startIndex: 7 }], lineCount: 20, openScriptFromSplit: vi.fn(), isMobile: false, ...calls, ...over,
  }));
  return { hook, calls };
}

describe('useEditorAddress', () => {
  it('?scene= jumps to that scene once the script is up', () => {
    const { calls } = setup({ scene: 'b' });
    expect(calls.jumpToScene).toHaveBeenCalledWith(1);
  });

  it('?line= puts the caret on that line, clamped to the script, without remembering the jump', () => {
    const { calls } = setup({ line: '99' });
    expect(calls.jumpToLine).toHaveBeenCalledWith(19, false);
  });

  it('?panel= opens that rail section in the side rail on a desk and in the sheet on a phone', () => {
    const desk = setup({ panel: 'notes' });
    expect(desk.calls.setRightPanel).toHaveBeenCalledWith('notes');
    expect(desk.calls.setShowRightSidebar).toHaveBeenCalledWith(true);
    const phone = setup({ panel: 'audio' }, { isMobile: true });
    expect(phone.calls.setSheet).toHaveBeenCalledWith('tools');
  });

  it('?note= is handed back as the note to open', () => {
    const { hook } = setup({ note: 'n1' });
    expect(hook.result.current.pendingNote).toBe('n1');
  });

  it('an unknown ?panel= opens nothing', () => {
    const { calls, hook } = setup({ panel: 'nope' });
    expect(calls.setRightPanel).not.toHaveBeenCalled();
    expect(hook.result.current.initialPanel).toBeNull();
  });
});
