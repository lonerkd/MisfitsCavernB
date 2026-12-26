// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useScriptDocument } from './useScriptDocument';

describe('useScriptDocument', () => {
  it('starts empty: no scripts, the default title page, no profiles, no starting words', () => {
    const { result } = renderHook(() => useScriptDocument());
    expect(result.current.scripts).toEqual([]);
    expect(result.current.charProfiles).toEqual([]);
    expect(result.current.sessionStartWords).toBe(0);
    expect(typeof result.current.titlePage.title).toBe('string');
  });
  it('holds what the page sets, and a title page change builds on the one before', () => {
    const { result } = renderHook(() => useScriptDocument());
    act(() => { result.current.setSessionStartWords(1200); result.current.setTitlePage((p) => ({ ...p, title: 'Ferry' })); });
    act(() => { result.current.setTitlePage((p) => ({ ...p, author: 'Sam' })); });
    expect(result.current.sessionStartWords).toBe(1200);
    expect([result.current.titlePage.title, result.current.titlePage.author]).toEqual(['Ferry', 'Sam']);
  });
});
