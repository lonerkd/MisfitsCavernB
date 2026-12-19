// @vitest-environment jsdom
// The Spotify provider's player lifecycle: what the suite believes is playing must never outlive the player that
// reported it (the island holds "now playing" on every page from this state).
import React, { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';

let token: string | null = 'tok-a';
vi.mock('../spotify/auth', () => ({ getValidToken: async () => token, logoutSpotify: () => {} }));
let premium: boolean | null = true;
vi.mock('../spotify/account', async (orig) => ({ ...(await orig<typeof import('../spotify/account')>()),
  fetchAccount: async () => (premium === null ? null : { product: premium ? 'premium' : 'free', isPremium: premium, displayName: null }) }));

let paned = false;
vi.mock('@/lib/split/pane', () => ({ inPane: () => paned }));

type Listener = (arg: unknown) => void;
let players: FakePlayer[] = [];
class FakePlayer {
  listeners = new Map<string, Listener>();
  disconnected = false;
  constructor() { players.push(this); }
  addListener(event: string, cb: Listener) { this.listeners.set(event, cb); }
  async connect() { return true; }
  disconnect() { this.disconnected = true; }
  emit(event: string, arg?: unknown) { this.listeners.get(event)?.(arg); }
}
const stateOf = (name: string, paused: boolean) => ({
  paused, position: 12_000, duration: 200_000,
  track_window: { current_track: { name, artists: [{ name: 'Ana Ruiz' }] } },
});

import { SpotifyProvider, useSpotify } from './SpotifyContext';

let seen: ReturnType<typeof useSpotify>;
function Probe() {
  const s = useSpotify();
  useEffect(() => { seen = s; });
  return null;
}
// Generous: the provider's async chain slips past a short wait under a loaded full-suite run.
const flush = () => act(async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  token = 'tok-a';
  premium = true;
  paned = false;
  players = [];
  (window as unknown as { Spotify: unknown }).Spotify = { Player: FakePlayer };
});
afterEach(() => { cleanup(); delete (window as unknown as { Spotify?: unknown }).Spotify; });

describe('SpotifyProvider', () => {
  it('makes no player in a split-screen pane (the split page around it holds the one player)', async () => {
    paned = true;
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush();
    expect(players).toHaveLength(0);
  });

  it('reports what the player says is playing', async () => {
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush();
    expect(players).toHaveLength(1);
    act(() => players[0].emit('player_state_changed', stateOf('Harbor Lights', false)));
    expect(seen.currentTrack?.name).toBe('Harbor Lights');
    expect(seen.isPlaying).toBe(true);
    expect(seen.durationMs).toBe(200_000);
  });

  it('signing out leaves nothing of the old player behind: no track, not playing, no player to drive', async () => {
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush();
    act(() => players[0].emit('player_state_changed', stateOf('Harbor Lights', false)));
    expect(seen.isPlaying).toBe(true);

    token = null; // signed out
    await act(async () => { window.dispatchEvent(new Event('spotify-auth-changed')); await Promise.resolve(); await Promise.resolve(); });

    expect(players[0].disconnected).toBe(true);
    expect(seen.isAuthenticated).toBe(false);
    expect(seen.currentTrack).toBeNull();
    expect(seen.isPlaying).toBe(false);
    expect(seen.progressMs).toBe(0);
    expect(seen.durationMs).toBe(0);
    expect(seen.player).toBeNull();
    expect(seen.deviceId).toBeNull();
  });

  it('another account signing in starts from nothing: the previous account\'s song is not shown before the new player reports', async () => {
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush();
    act(() => players[0].emit('player_state_changed', stateOf('Old account song', false)));

    token = null;
    await act(async () => { window.dispatchEvent(new Event('spotify-auth-changed')); await Promise.resolve(); await Promise.resolve(); });
    token = 'tok-b';
    await act(async () => { window.dispatchEvent(new Event('spotify-auth-changed')); await Promise.resolve(); await Promise.resolve(); });
    await flush();

    expect(players).toHaveLength(2);
    expect(players[1]).not.toBe(players[0]);
    expect(seen.isAuthenticated).toBe(true);
    expect(seen.currentTrack).toBeNull(); // until the new player reports in
    expect(seen.isPlaying).toBe(false);
    expect(seen.player).toBe(players[1]);
  });

  it('a Free account gets previews, not a dead in-app player: no SDK player is created and Premium is not claimed', async () => {
    premium = false;
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush(); await flush();
    expect(seen.isPremium).toBe(false);
    expect(seen.useIframeFallback).toBe(true);
    expect(players).toHaveLength(0);
    expect(seen.playerReady).toBe(false);
  });

  it('Free mode does not stick to the next account: signing out and in as Premium starts the in-app player again', async () => {
    premium = false;
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush(); await flush();
    expect(seen.useIframeFallback).toBe(true);
    token = null;
    await act(async () => { window.dispatchEvent(new Event('spotify-auth-changed')); await Promise.resolve(); await Promise.resolve(); });
    expect(seen.isPremium).toBeNull();
    expect(seen.useIframeFallback).toBe(false);
    premium = true; token = 'tok-b';
    await act(async () => { window.dispatchEvent(new Event('spotify-auth-changed')); await Promise.resolve(); await Promise.resolve(); });
    await flush(); await flush();
    expect(seen.isPremium).toBe(true);
    expect(seen.useIframeFallback).toBe(false);
    expect(players).toHaveLength(1);
  });

  it('an account Spotify will not describe stays unknown, and the player still tries', async () => {
    premium = null;
    render(<SpotifyProvider><Probe /></SpotifyProvider>);
    await flush(); await flush();
    expect(seen.isPremium).toBeNull();
    expect(seen.useIframeFallback).toBe(false);
    expect(players).toHaveLength(1);
  });
});
