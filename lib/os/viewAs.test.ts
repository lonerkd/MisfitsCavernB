// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { effectiveOwner, previewRights, setViewAs, setViewAsRole, useViewAs, useViewAsRole } from './viewAs';

beforeEach(() => act(() => { setViewAs('p1', 'owner'); setViewAs('p2', 'owner'); }));

describe('view as', () => {
  it('is the real view until the owner chooses another', () => {
    const { result } = renderHook(() => useViewAs('p1'));
    expect(result.current).toBe('owner');
    act(() => setViewAs('p1', 'crew'));
    expect(result.current).toBe('crew');
    act(() => setViewAs('p1', 'outsider'));
    expect(result.current).toBe('outsider');
    act(() => setViewAs('p1', 'owner'));
    expect(result.current).toBe('owner');
  });

  it('is per project', () => {
    const a = renderHook(() => useViewAs('p1'));
    const b = renderHook(() => useViewAs('p2'));
    act(() => setViewAs('p1', 'crew'));
    expect(a.result.current).toBe('crew');
    expect(b.result.current).toBe('owner');
  });

  it('survives a reload of the tab (session storage), and has no mode without a project', () => {
    act(() => setViewAs('p1', 'crew'));
    expect(JSON.parse(sessionStorage.getItem('mc_view_as')!)).toEqual({ p1: 'crew' });
    expect(renderHook(() => useViewAs(null)).result.current).toBe('owner');
  });

  it('only a real owner in the owner view has owner controls', () => {
    expect(effectiveOwner(true, 'owner')).toBe(true);
    expect(effectiveOwner(true, 'crew')).toBe(false);
    expect(effectiveOwner(true, 'outsider')).toBe(false);
    expect(effectiveOwner(false, 'owner')).toBe(false);
  });
});

describe('view as a role', () => {
  it('is an unnamed crew member with ordinary access until the owner chooses a craft', () => {
    const { result } = renderHook(() => useViewAsRole('rp1'));
    expect(result.current).toEqual({ craft: null, tier: 'contributor' });
    act(() => setViewAsRole('rp1', { craft: 'Gaffer', tier: 'viewer' }));
    expect(result.current).toEqual({ craft: 'Gaffer', tier: 'viewer' });
  });

  it('is per project, and has a default without one', () => {
    const a = renderHook(() => useViewAsRole('rp2'));
    const b = renderHook(() => useViewAsRole('rp3'));
    act(() => setViewAsRole('rp2', { craft: 'Producer', tier: 'lead' }));
    expect(a.result.current.craft).toBe('Producer');
    expect(b.result.current.craft).toBeNull();
    expect(renderHook(() => useViewAsRole(null)).result.current).toEqual({ craft: null, tier: 'contributor' });
  });

  it('is kept for the tab (session storage) and can be cleared back to no craft', () => {
    act(() => setViewAsRole('rp4', { craft: 'Editor', tier: 'contributor' }));
    expect(JSON.parse(sessionStorage.getItem('mc_view_as_role')!).rp4).toEqual({ craft: 'Editor', tier: 'contributor' });
    const { result } = renderHook(() => useViewAsRole('rp4'));
    act(() => setViewAsRole('rp4', { craft: null, tier: 'contributor' }));
    expect(result.current.craft).toBeNull();
  });
});

describe('a named crew member to preview as', () => {
  const person = { userId: 'u9', name: '@jordan', crafts: ['Editor', 'Gaffer'], overrides: { 'budget.read': true, 'script.write': false } };

  it('keeps the person with the role, and the rights stand for theirs', () => {
    const { result } = renderHook(() => useViewAsRole('rp9'));
    act(() => setViewAsRole('rp9', { craft: 'Gaffer', tier: 'contributor', person }));
    expect(result.current.person?.name).toBe('@jordan');
    expect(previewRights(result.current)).toEqual({ tier: 'contributor', crafts: ['Gaffer', 'Editor'], overrides: { 'budget.read': true, 'script.write': false } });
  });

  it('is a craft at an access with no overrides when nobody is named', () => {
    expect(previewRights({ craft: 'Producer', tier: 'lead' })).toEqual({ tier: 'lead', crafts: ['Producer'], overrides: {} });
    expect(previewRights({ craft: null, tier: 'viewer' })).toEqual({ tier: 'viewer', crafts: [], overrides: {} });
  });
});
