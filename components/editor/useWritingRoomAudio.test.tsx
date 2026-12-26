// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ playUri: vi.fn(), fail: false }));
vi.mock('@/lib/os/SpotifyContext', () => ({ useSpotify: () => ({ playUri: h.playUri }) }));
vi.mock('@/lib/supabase/audio', () => ({
  listAudioRefs: vi.fn(async (pid: string) => { if (h.fail) throw new Error('offline'); return [{ id: 'a', project_id: pid }]; }),
  audioRefUrl: (uri: string) => `https://files/${uri}`,
}));
import { useWritingRoomAudio } from './useWritingRoomAudio';

describe('useWritingRoomAudio', () => {
  it('reads the project’s references, and none when they cannot load', async () => {
    const { result, rerender } = renderHook(({ pid }) => useWritingRoomAudio(pid), { initialProps: { pid: 'p1' as string | undefined } });
    await waitFor(() => expect(result.current.refs).toEqual([{ id: 'a', project_id: 'p1' }]));
    h.fail = true;
    rerender({ pid: 'p2' });
    await waitFor(() => expect(result.current.refs).toEqual([]));
    h.fail = false;
  });
  it('plays each kind its own way', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const play = vi.fn(async () => {});
    const made: string[] = [];
    vi.stubGlobal('Audio', class { constructor(url: string) { made.push(url); } play = play; });
    const { result } = renderHook(() => useWritingRoomAudio(undefined));
    result.current.play({ reference_type: 'spotify', uri: 'spotify:track:1' });
    expect(h.playUri).toHaveBeenCalledWith('spotify:track:1');
    result.current.play({ reference_type: 'catalogue', uri: 'https://music.example/1' });
    expect(open).toHaveBeenCalledWith('https://music.example/1', '_blank', 'noopener,noreferrer');
    result.current.play({ reference_type: 'custom_upload', uri: 'p1/a.mp3' });
    expect(made).toEqual(['https://files/p1/a.mp3']);
    expect(play).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
