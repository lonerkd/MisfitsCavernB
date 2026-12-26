// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useEditorPanels } from './useEditorPanels';

describe('useEditorPanels', () => {
  it('starts with every dialog closed', () => {
    const { result } = renderHook(() => useEditorPanels());
    const p = result.current;
        expect([p.showWatermark, p.showTitleEditor, p.showCharBible, p.showStoryInterview, p.showCompare, p.showDiff]).toEqual(Array(6).fill(false));
    expect([p.bibleAt, p.diffRevisionId, p.goToSceneNum]).toEqual([null, null, '']);
  });
  it('opens and closes each panel on its own', () => {
    const { result } = renderHook(() => useEditorPanels());
    act(() => { result.current.setShowCharBible(true); result.current.setBibleAt('ADA'); result.current.setShowDiff(true); result.current.setDiffRevisionId('r1'); });
        expect([result.current.showCharBible, result.current.bibleAt, result.current.showDiff, result.current.diffRevisionId]).toEqual([true, 'ADA', true, 'r1']);
    expect(result.current.showCompare).toBe(false);
  });
});
