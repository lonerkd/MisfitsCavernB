// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useNoteDraft, type NoteDraftOwner } from './useNoteDraft';

const mount = (owner: NoteDraftOwner) => renderHook((o: NoteDraftOwner) => useNoteDraft(o), { initialProps: owner });

describe('useNoteDraft', () => {
  it('keeps the words after the panel is gone, until they are cleared', () => {
    const owner = { userId: 'u1', projectId: 'p1', scriptId: 's1' };
    const first = mount(owner);
    act(() => first.result.current[1]('Still up'));
    first.unmount();
    const again = mount(owner);
    expect(again.result.current[0]).toBe('Still up');
    act(() => again.result.current[1](''));
    again.unmount();
    expect(mount(owner).result.current[0]).toBe('');
  });

  it('never shows one person’s, script’s or project’s words to another', () => {
    const a = mount({ userId: 'u2', projectId: 'p1', scriptId: 's1' });
    act(() => a.result.current[1]('mine'));
    for (const other of [{ userId: 'u3', projectId: 'p1', scriptId: 's1' }, { userId: 'u2', projectId: 'p1', scriptId: 's2' }, { userId: 'u2', projectId: 'p2', scriptId: 's1' }]) {
      expect(mount(other).result.current[0]).toBe('');
    }
    a.rerender({ userId: 'u2', projectId: 'p1', scriptId: 's2' });
    expect(a.result.current[0]).toBe('');
    a.rerender({ userId: 'u2', projectId: 'p1', scriptId: 's1' });
    expect(a.result.current[0]).toBe('mine');
  });

  it('clears for every panel open on it, as after a save', () => {
    const owner = { userId: 'u4', scriptId: 's1' };
    const one = mount(owner);
    const two = mount(owner);
    act(() => one.result.current[1]('both'));
    expect(two.result.current[0]).toBe('both');
    act(() => one.result.current[1](''));
    expect(two.result.current[0]).toBe('');
  });
});
