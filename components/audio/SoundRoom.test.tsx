// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// The Sound room inside Library § Sound: its inner tab comes from `&sound=`,
// choosing a room writes it back, and the room works on the Studio's open
// project (handed in as a prop) — no page header of its own, the Library's
// leads. Contexts are mocked; the scenes/library rooms load on demand.
const state = vi.hoisted(() => ({ sound: null as string | null, q: null as string | null, authed: false, configured: true }));
vi.mock('@/lib/hooks/useSearchParam', () => ({ useSearchParam: (name: string) => (name === 'q' ? state.q : state.sound) }));
vi.mock('@/lib/os/SpotifyContext', () => ({ useSpotify: () => ({ isAuthenticated: state.authed, isPremium: null, playUri: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false, landscape: false, keyboard: 0, typing: false, height: 800, offset: 0 }) }));
vi.mock('@/lib/brief', () => ({ useCanShape: () => true }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/supabase/audio', () => ({
  addAudioRef: vi.fn(async () => {}),
  getLatestScript: vi.fn(async () => null),
  listSceneChoices: vi.fn(async () => []),
  listAudioRefs: vi.fn(async () => []),
}));
vi.mock('@/lib/os/facts', () => ({ readAnswers: vi.fn(async () => ({})) }));
vi.mock('@/lib/spotify/auth', () => ({
  redirectToSpotifyAuth: vi.fn(async () => null),
  get SPOTIFY_CONFIGURED() { return state.configured; },
  SPOTIFY_SETUP_GUIDANCE: 'Set NEXT_PUBLIC_SPOTIFY_CLIENT_ID and register the redirect URI.',
}));
const spotifySearch = vi.hoisted(() => vi.fn(async () => [] as unknown[]));
vi.mock('@/lib/spotify/search', () => ({ searchSpotify: spotifySearch }));
vi.mock('./SoundDeck', () => ({ SoundDeck: () => <div>the deck</div> }));
vi.mock('./ProjectMatches', () => ({ ProjectMatches: () => null }));
vi.mock('./TagToScene', () => ({ TagToScene: () => null }));
vi.mock('./SpotifyPreview', () => ({ SpotifyPreview: ({ children }: { children: (b: null, f: null) => React.ReactNode }) => <>{children(null, null)}</> }));
vi.mock('@/components/ui/lazyPanel', () => ({ lazyPanel: () => () => <div>a loaded room</div> }));

import { SoundRoom } from './SoundRoom';

const project = { id: 'p1', title: 'Night Shift', creator_id: 'u1' };

beforeEach(() => {
  state.sound = null;
  state.q = null;
  state.authed = false;
  state.configured = true;
  window.history.replaceState(null, '', '/studio?tab=library&section=sound');
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('SoundRoom', () => {
  it('opens on scenes, with the three rooms and no page header of its own', () => {
    render(<SoundRoom project={project} userId="u1" />);
    expect(screen.getByRole('tab', { name: 'scenes' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'search' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'library' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Sound' })).toBeNull();
    expect(screen.getByText('a loaded room')).toBeTruthy(); // the scenes timeline, dynamically loaded
  });

  it('opens the room &sound= names', () => {
    state.sound = 'search';
    render(<SoundRoom project={project} userId="u1" />);
    expect(screen.getByRole('tab', { name: 'search' }).getAttribute('aria-selected')).toBe('true');
    // Signed out of Spotify, the Find room asks to connect; scenes and library work without it.
    expect(screen.getByRole('button', { name: /Connect Spotify/ })).toBeTruthy();
  });

  it('unconfigured Spotify shows the setup, not a dead Connect button', () => {
    state.sound = 'search';
    state.configured = false;
    render(<SoundRoom project={project} userId="u1" />);
    expect(screen.queryByRole('button', { name: /Connect Spotify/ })).toBeNull();
    expect(screen.getByText(/NEXT_PUBLIC_SPOTIFY_CLIENT_ID/)).toBeTruthy();
    expect(screen.getByText(/Premium plays full songs in the app; a Free account hears previews/)).toBeTruthy();
  });

  it('an unknown &sound= falls back to scenes', () => {
    state.sound = 'nonsense';
    render(<SoundRoom project={project} userId="u1" />);
    expect(screen.getByRole('tab', { name: 'scenes' }).getAttribute('aria-selected')).toBe('true');
  });

  it('choosing a room writes &sound= into the Studio address, keeping tab and section', () => {
    render(<SoundRoom project={project} userId="u1" />);
    fireEvent.click(screen.getByRole('tab', { name: 'library' }));
    expect(screen.getByRole('tab', { name: 'library' }).getAttribute('aria-selected')).toBe('true');
    const q = new URLSearchParams(window.location.search);
    expect(q.get('tab')).toBe('library');
    expect(q.get('section')).toBe('sound');
    expect(q.get('sound')).toBe('library');
  });

  it('following another &sound= link while here switches the room', () => {
    const { rerender } = render(<SoundRoom project={project} userId="u1" />);
    state.sound = 'search';
    rerender(<SoundRoom project={project} userId="u1" />);
    expect(screen.getByRole('tab', { name: 'search' }).getAttribute('aria-selected')).toBe('true');
  });

  it('with no project open the rooms say so instead of loading another project’s', () => {
    state.sound = 'library';
    render(<SoundRoom project={null} userId="u1" />);
    expect(screen.getByText('No active project')).toBeTruthy();
    expect(screen.queryByText('a loaded room')).toBeNull();
  });

  it('a linked &q= search opens in the box and runs once Spotify is connected', async () => {
    state.sound = 'search';
    state.q = 'dark ambient horror score night';
    state.authed = true;
    render(<SoundRoom project={project} userId="u1" />);
    expect(await screen.findByDisplayValue('dark ambient horror score night')).toBeTruthy();
    expect(spotifySearch).toHaveBeenCalledWith('dark ambient horror score night', 'track', 0);
  });
});
