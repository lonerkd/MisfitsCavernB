// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('./useLineCutNotes', () => ({ useLineCutNotes: () => ({ notes: [], setResolved: vi.fn() }) }));
import { useEditorMargins } from './useEditorMargins';

function setup(over: Record<string, unknown> = {}) {
  const calls = { setPendingNote: vi.fn(), setActiveView: vi.fn(), setCursorLine: vi.fn(), scrollWriteToLine: vi.fn(), jumpToLine: vi.fn(), setBibleAt: vi.fn(), setShowCharBible: vi.fn() };
  const lines = [{ type: 'slug', text: 'INT. A - DAY' }, { type: 'character', text: 'ANA' }, { type: 'dialogue', text: 'Hi.' }];
  const hook = renderHook(() => useEditorMargins({
    currentScript: { project_id: 'p1' }, sessionUser: { id: 'u1' }, parsedScenes: [{ startIndex: 0 }] as never, sceneIndex: { rows: [] } as never, lines,
    shootDays: { rows: [] }, projectCharacters: { rows: [{ id: 'c1', name: 'Ana' }] }, sceneStates: { rows: [] }, castings: {}, charStats: [],
    currentSceneIdx: 0, cursorLine: 1, bd: { state: { tags: { rows: [] }, elements: { rows: [] }, categories: { rows: [] } } } as never,
    sceneIds: [null], content: 'INT. A - DAY\nANA\nHi.', textareaRef: { current: null }, toastRef: { current: vi.fn() }, pendingNote: null, ...calls, ...over,
  }));
  return { hook, calls };
}

describe('useEditorMargins', () => {
  it('has no cue card when the caret is not on a character cue', () => {
    const { hook } = setup({ cursorLine: 0 });
    expect(hook.result.current.cue.card).toBeNull();
    expect(hook.result.current.cue.line).toBe(0);
  });

  it('builds the cue card for the character the caret is on', () => {
    const { hook } = setup({ cursorLine: 1 });
    expect(hook.result.current.cue.card?.name).toBe('ANA');
  });

  it('maps character names to ids upper-cased, for the cue lookup', () => {
    const { hook } = setup();
    expect(hook.result.current.nameToId.get('ANA')).toBe('c1');
  });

  it('the cue card verbs open the character bible and jump to the first spoken line', () => {
    const { hook, calls } = setup();
    hook.result.current.cueVerbs.onOpenBible('ANA');
    expect(calls.setBibleAt).toHaveBeenCalledWith('ANA');
    expect(calls.setShowCharBible).toHaveBeenCalledWith(true);
    hook.result.current.cueVerbs.onFirstLine('ANA');
    expect(calls.jumpToLine).toHaveBeenCalledWith(2);
  });
});
