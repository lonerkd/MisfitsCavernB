// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const h = vi.hoisted(() => ({ priors: { failed: '' as string }, calls: [] as [string, unknown][] }));
vi.mock('@/lib/studio', () => {
  const rec = (name: string, value: unknown) => (arg: unknown) => { h.calls.push([name, arg]); return value; };
  return {
    useReadingCorrections: rec('corrections', { list: [] }),
    useProjectLocations: rec('locations', []),
    useLineOverrides: rec('lineOverrides', {}),
    useReadingMemory: (arg: unknown) => { h.calls.push(['memory', arg]); return { writerMemory: 'm', refresh: () => {} }; },
    useSuitePriors: (a: unknown, b: unknown) => { h.calls.push(['priors', [a, b]]); return h.priors; },
    useShootDays: rec('days', { rows: [] }),
    useCharacters: rec('characters', { rows: [] }),
    useSceneStates: rec('states', { rows: [] }),
  };
});
import { useFilm } from './useFilm';

const args = { scriptId: 's1', scriptProjectId: 'p1', activeProjectId: 'p2', userId: 'u1' };

describe('useFilm', () => {
  it('reads each part for the id it follows: the script, its project, the session project, the person', () => {
    h.calls.length = 0; h.priors.failed = '';
    const toast = vi.fn();
    const { result } = renderHook(() => useFilm({ ...args, toast }));
    const by = Object.fromEntries(h.calls.map(([k, v]) => [k, v]));
    expect(by).toMatchObject({ corrections: 'p1', locations: 'p2', lineOverrides: 's1', memory: 'u1', priors: ['p1', 's1'], days: 'p1', characters: 'p1', states: 'p1' });
    expect(result.current.writerMemory).toBe('m');
    expect(toast).not.toHaveBeenCalled();
  });
  it('says so when part of what the project knows could not load, and reads nothing for no script', () => {
    h.calls.length = 0; h.priors.failed = 'casting';
    const toast = vi.fn();
    renderHook(() => useFilm({ scriptId: undefined, scriptProjectId: undefined, activeProjectId: undefined, userId: undefined, toast }));
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('casting'), 'error');
    expect(Object.fromEntries(h.calls).corrections).toBeNull();
  });
});
