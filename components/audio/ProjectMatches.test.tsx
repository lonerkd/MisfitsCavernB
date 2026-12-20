// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { ProjectMatches } from './ProjectMatches';

const toast = vi.fn();
const move = vi.fn();
vi.mock('@/lib/os/SpotifyContext', () => ({ useSpotify: () => ({ playUri: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/supabase/audio', () => ({
  listAudioRefs: async () => [{ id: 'r1', reference_type: 'spotify', title: 'Night Drive', uri: 'spotify:track:1', for_scene: null, role: null, tags: [], created_at: '2026-01-01', description: null }],
  listProjectSfx: async () => [],
  listSceneChoices: async () => [{ id: 's1', label: 'Scene 1', scriptId: null }, { id: 's2', label: 'Scene 2', scriptId: null }],
  moveAudioRefScene: (...a: unknown[]) => move(...a),
}));

describe('ProjectMatches tag in place (S3)', () => {
  afterEach(cleanup);
  beforeEach(() => { toast.mockClear(); move.mockReset(); });

  it('tags a saved song to a scene with a conditional write and says so', async () => {
    move.mockResolvedValue(true);
    render(<ProjectMatches projectId="p" query="night" />);
    const pick = await screen.findByLabelText('Tag Night Drive to a scene');
    await act(async () => { fireEvent.change(pick, { target: { value: 's2' } }); });
    expect(move).toHaveBeenCalledWith('r1', null, 's2');
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Tagged to the scene', 'success'));
    expect(screen.getByText(/in Scene 2/)).toBeTruthy();
  });

  it('says so when someone else changed the tag first', async () => {
    move.mockResolvedValue(false);
    render(<ProjectMatches projectId="p" query="night" />);
    const pick = await screen.findByLabelText('Tag Night Drive to a scene');
    await act(async () => { fireEvent.change(pick, { target: { value: 's1' } }); });
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('changed this track'), 'error'));
    expect(screen.getByText(/not in a scene yet/)).toBeTruthy();
  });
});
