// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const PODCAST = 'COLD OPEN\n\nHOST: Welcome back.\nGUEST: Glad to be here.\n';
vi.mock('@/lib/studio', () => ({ fetchScriptContent: vi.fn(async () => PODCAST) }));
vi.mock('@/lib/studio/reading-context', () => ({ loadReadingContext: vi.fn(async () => ({})) }));
vi.mock('@/lib/supabase/scripts', () => ({
  listScriptCharacters: vi.fn(async () => []),
  addScriptCharacter: vi.fn(),
  updateScriptCharacter: vi.fn(),
}));
import { useScriptCharacters } from './useScriptCharacters';
import { fetchScriptContent } from '@/lib/studio';

afterEach(cleanup);

describe('a slow read of the script that was open before', () => {
  it('does not replace the cast of the script open now', async () => {
    let release!: (text: string) => void;
    vi.mocked(fetchScriptContent).mockImplementationOnce(() => new Promise<string>((r) => { release = r; }));
    const h = renderHook(({ id }) => useScriptCharacters(id, 'u1', 'podcast'), { initialProps: { id: 'old' } });
    h.rerender({ id: 'new' });
    await waitFor(() => expect(h.result.current.status).toBe('ready'));
    await act(async () => { release('COLD OPEN\n\nSTRANGER: I am from the other script.\n'); });
    expect(h.result.current.status).toBe('ready');
    expect(h.result.current.chars.map((c) => c.name).sort()).toEqual(['GUEST', 'HOST']);
  });
});

describe('the Studio cast list reads a script with its own rules', () => {
  it('a podcast script lists both speakers; read as a screenplay it would list none', async () => {
    const podcast = renderHook(() => useScriptCharacters('s1', 'u1', 'podcast'));
    await waitFor(() => expect(podcast.result.current.status).toBe('ready'));
    expect(podcast.result.current.chars.map((c) => c.name).sort()).toEqual(['GUEST', 'HOST']);

    const asScreenplay = renderHook(() => useScriptCharacters('s1', 'u1', null));
    await waitFor(() => expect(asScreenplay.result.current.status).toBe('ready'));
    expect(asScreenplay.result.current.chars.map((c) => c.name)).not.toContain('GUEST');
  });
});
