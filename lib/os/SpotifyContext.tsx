'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback, useSyncExternalStore } from 'react';
import { getValidToken, logoutSpotify } from '../spotify/auth';
import { controlPlayback, fetchPlayback, type PlaybackDevice } from '../spotify/playback';
import { useToast } from '@/components/ui/Toast';
import { inPane } from '@/lib/split/pane';

interface SpotifyContextValue {
  isAuthenticated: boolean;
  /** Spotify's word on the connected account: true Premium, false Free, null not known yet (never assumed). */
  isPremium: boolean | null;
  isSDKReady: boolean;
  /** The in-app player has a device Spotify can be told to play on. */
  playerReady: boolean;
  /** Why the in-app player could not start, when it could not; previews still work. */
  sdkError: string | null;
  player: any | null;
  deviceId: string | null;
  currentTrack: Spotify.Track | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volume: number;
  useIframeFallback: boolean;
  setUseIframeFallback: (v: boolean) => void;
  /** The device the music is on right now when it is not this browser (the phone's Spotify app, the desktop app…); null when it is here or nothing plays. */
  elsewhere: PlaybackDevice | null;
  /** Move the music to this browser's player. */
  playHere: () => Promise<boolean>;
  seek: (positionMs: number) => void;
  /** Resolves true when Spotify accepted the song; a refusal is toasted, never silent. */
  playUri: (uri: string) => Promise<boolean>;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolumeLevel: (vol: number) => void;
  logout: () => void;
}

const Ctx = createContext<SpotifyContextValue | null>(null);

// Whether Spotify's Web Playback SDK has loaded: the SDK announces it once,
// through a global callback, and then stays loaded for the page's life.
const sdkListeners = new Set<() => void>();
const sdkReady = () => typeof window !== 'undefined' && !!window.Spotify;
const subscribeSdk = (onChange: () => void) => { sdkListeners.add(onChange); return () => { sdkListeners.delete(onChange); }; };
const announceSdkReady = () => sdkListeners.forEach((l) => l());

export function SpotifyProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const isSDKReady = useSyncExternalStore(subscribeSdk, sdkReady, () => false);
  const [player, setPlayer] = useState<any | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<Spotify.Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [volume, setVolumeState] = useState(0.5);
  const volumeRef = useRef(0.5);
  const setVolume = useCallback((v: number) => { volumeRef.current = v; setVolumeState(v); }, []);

  // Music already playing on another of the person's devices: read it, show it, drive it (lib/spotify/playback.ts).
  const [elsewhereDevice, setElsewhere] = useState<PlaybackDevice | null>(null);
  const elsewhere = isAuthenticated ? elsewhereDevice : null; // signed out: nothing is playing "elsewhere"
  // Premium is read from Spotify, not assumed. Free means previews (the embedded players); a person may still
  // flip the disc themselves, and that choice belongs to this account only — it resets when the account does.
  const [isPremium, setIsPremium] = useState<boolean | null>(null);
  // The player waits for Spotify's answer about the account: starting it while
  // unknown would create (and briefly connect) a player a Free account cannot use.
  const [accountChecked, setAccountChecked] = useState(false);
  const [fallbackOverride, setFallbackOverride] = useState<boolean | null>(null);
  const useIframeFallback = fallbackOverride ?? isPremium === false;
  const setUseIframeFallback = useCallback((v: boolean) => setFallbackOverride(v), []);
  const [sdkError, setSdkError] = useState<string | null>(null);

  const authGeneration = useRef(0);
  const knownToken = useRef<string | null>(null);
  useEffect(() => {
    const checkToken = async () => {
      const generation = ++authGeneration.current;
      const token = await getValidToken();
      if (generation !== authGeneration.current) return;
      if (token !== knownToken.current) {
        // A different account (or none): nothing the last one was — Premium, Free mode, a player error — carries over.
        knownToken.current = token;
        setIsPremium(null);
        setAccountChecked(false);
        setFallbackOverride(null);
        setSdkError(null);
      }
      setIsAuthenticated(!!token);
      if (!token) return;
      // Lazy: the account read is not first-paint weight on every page.
      const { fetchAccount } = await import('../spotify/account');
      const account = await fetchAccount();
      if (generation !== authGeneration.current) return;
      if (account) setIsPremium(account.isPremium);
      setAccountChecked(true);
    };

    checkToken();

    const onAuthChange = () => checkToken();
    window.addEventListener('spotify-auth-changed', onAuthChange);
    return () => window.removeEventListener('spotify-auth-changed', onAuthChange);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !accountChecked || useIframeFallback || isPremium === false) return;
    // A split-screen pane: the split page around it holds the one player, so a pane never adds a second (and a third) device.
    if (inPane()) return;

    window.onSpotifyWebPlaybackSDKReady = announceSdkReady;
    if (window.Spotify) { announceSdkReady(); return; }
    // One script tag for the page's life, however often this effect re-runs (signing in and out, flipping Free mode).
    if (document.querySelector('script[data-mc-spotify-sdk]')) return;
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    script.dataset.mcSpotifySdk = '1';
    script.onerror = () => setSdkError('Spotify’s player could not load (a blocker or the network). Preview on a row still works.');
    document.body.appendChild(script);
  }, [isAuthenticated, accountChecked, useIframeFallback, isPremium]);

  useEffect(() => {
    if (!isSDKReady || !isAuthenticated || !accountChecked || useIframeFallback || isPremium === false || inPane()) return;

    let localPlayer: any;
    let cancelled = false;

    const initPlayer = async () => {
      const token = await getValidToken();
      if (!token || cancelled) return;

      localPlayer = new window.Spotify.Player({
        name: 'The Cavern Web Player',
        getOAuthToken: (cb: (token: string) => void) => {
          getValidToken().then(t => {
            if (t) cb(t);
            else setIsAuthenticated(false); // no token to give the SDK: say disconnected, do not leave it waiting
          });
        },
        volume: volumeRef.current
      });

      localPlayer.addListener('ready', ({ device_id }: { device_id: string }) => {
        setDeviceId(device_id);
        setSdkError(null);
      });

      localPlayer.addListener('not_ready', ({ device_id }: { device_id: string }) => {
        setDeviceId((current) => (current === device_id ? null : current));
      });

      localPlayer.addListener('player_state_changed', (state: Spotify.PlaybackState | null) => {
        if (!state) {
          // The device went away: its song is not still playing here.
          setCurrentTrack(null); setIsPlaying(false); setProgressMs(0); setDurationMs(0);
          return;
        }
        setCurrentTrack(state.track_window.current_track);
        setIsPlaying(!state.paused);
        setProgressMs(state.position);
        setDurationMs(state.duration);
      });

      localPlayer.addListener('initialization_error', ({ message }: { message: string }) => {
        setSdkError(`Spotify’s player could not start here: ${message}. Preview on a row still works.`);
      });

      localPlayer.addListener('authentication_error', () => {
        setIsAuthenticated(false);
        setIsPremium(null);
        setFallbackOverride(null);
        toast('Spotify sign-in was refused. Connect Spotify again to play in the app.', 'error');
      });

      localPlayer.addListener('account_error', () => {
        // The SDK's own word: this account cannot use the in-app player (no Premium). Previews take over.
        setIsPremium(false);
        setFallbackOverride(null);
      });

      const connected = await localPlayer.connect().catch(() => false);
      if (cancelled) { localPlayer.disconnect(); return; }
      if (!connected) setSdkError('Spotify’s player could not connect. Preview on a row still works.');
      setPlayer(localPlayer);
    };

    void initPlayer();

    return () => {
      cancelled = true;
      if (localPlayer) localPlayer.disconnect();
      // A disconnected player has no track, no position and no controls: leaving them here would show the last
      // account's song (and let a button drive a dead player) until the next player reports in, which it may
      // never do if the person has just signed out or switched Spotify account.
      setPlayer(null);
      setDeviceId(null);
      setCurrentTrack(null);
      setIsPlaying(false);
      setProgressMs(0);
      setDurationMs(0);
    };
  }, [isSDKReady, isAuthenticated, accountChecked, useIframeFallback, isPremium, toast]);

  // Poll what Spotify is playing while the page is in view: a song started on the phone appears here (and the other way round).
  useEffect(() => {
    // In a split-screen pane the split page around it already asks; two panes asking too would triple the calls.
    if (!isAuthenticated || inPane()) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let waitUntil = 0;
    let failures = 0;
    let hadRemote = false;
    const tick = async () => {
      if (!alive) return;
      if (document.visibilityState === 'visible' && Date.now() >= waitUntil) {
        const r = await fetchPlayback();
        if (!alive) return;
        if (!r.ok) {
          // Spotify's own wait when it gave one; otherwise back off (4 s, 8 s … at most a minute) so an expired token or a missing
          // permission does not hammer the API on every page, every four seconds, for as long as the tab is open.
          failures += 1;
          waitUntil = Date.now() + Math.max(r.retryAfterMs, Math.min(60_000, 4000 * 2 ** failures));
        } else if (r.playback && !(deviceId && r.playback.device.id === deviceId)) {  // this browser's own player only when both ids are real and equal
          failures = 0;
          hadRemote = true;
          const pb = r.playback;
          setElsewhere(pb.device);
          setCurrentTrack(pb.track as unknown as Spotify.Track);
          setIsPlaying(pb.isPlaying);
          setProgressMs(pb.progressMs);
          setDurationMs(pb.durationMs);
          if (pb.device.volumePercent != null) setVolume(pb.device.volumePercent / 100);
        } else {
          failures = 0;
          setElsewhere(null);
          // The music that was shown came from another device and has stopped (or moved here): do not keep showing that song.
          if (hadRemote) { hadRemote = false; setCurrentTrack(null); setIsPlaying(false); setProgressMs(0); setDurationMs(0); }
        }
      }
      timer = setTimeout(tick, 4000);
    };
    void tick();
    const onVisible = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); void tick(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [isAuthenticated, deviceId, setVolume]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setProgressMs(p => Math.min(p + 1000, durationMs));
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, durationMs]);

  const playUri = useCallback(async (uri: string): Promise<boolean> => {
    const { playFailureMessage, playRequestBody } = await import('../spotify/account');
    const body = playRequestBody(uri);
    if (!body) { toast('That is not a Spotify song or playlist the player can play.', 'error'); return false; }
    if (useIframeFallback) {
      toast(isPremium === false
        ? 'In-app playback needs Spotify Premium. Use Preview on the row to hear it here.'
        : 'Free mode is on: use Preview on the row, or turn Free mode off in the player settings.', 'error');
      return false;
    }
    // Music goes where the music already is: the phone's app if that is playing, otherwise this browser.
    // A device Spotify reports with no id (a restricted one) cannot be told to play a song: say so rather than start a second player here.
    if (elsewhere && !elsewhere.id) { toast(`${elsewhere.name} will not take a song from here. Use “Play here” to bring the music to this browser first.`, 'error'); return false; }
    const target = elsewhere?.id ?? deviceId;
    if (!target) {
      toast(sdkError ?? (isAuthenticated
        ? 'The in-app player is still connecting. Give it a moment, or use Preview on the row.'
        : 'Connect Spotify to play this: use Connect Spotify on the Find tab.'), 'error');
      return false;
    }
    const token = await getValidToken();
    if (!token) { toast('Connect Spotify to play this: use Connect Spotify on the Find tab.', 'error'); return false; }
    try {
      const res = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(target)}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        // A 403 is not proof of a Free account (Development-Mode allowlist,
        // the app owner's Premium, a restricted device all refuse the same
        // way): Premium stays whatever /me said, or unknown.
        toast(playFailureMessage(res.status, isPremium), 'error');
        return false;
      }
      return true;
    } catch {
      toast('Spotify could not be reached just now. Preview on the row still works.', 'error');
      return false;
    }
  }, [deviceId, elsewhere, useIframeFallback, isPremium, isAuthenticated, sdkError, toast]);

  // Controls drive whichever device has the music: the phone's app through the Web API, or this browser's player.
  // A refusal is said out loud: Spotify answers 403 to an account without Premium or a device with no session, and a silent
  // button looks broken. Resolves true when the device did it.
  const driveRemote = useCallback(async (c: Parameters<typeof controlPlayback>[0]): Promise<boolean> => {
    const ok = await controlPlayback(c, elsewhere?.id);
    if (!ok) toast(`Spotify would not do that on ${elsewhere?.name ?? 'that device'}. Controlling another device needs Spotify Premium and a device that is awake.`, 'error');
    return ok;
  }, [elsewhere, toast]);

  const noLocalPlayer = useCallback(() => {
    toast(useIframeFallback
      ? 'Free mode plays through Spotify’s own players below — there is no in-app transport to drive.'
      : 'The in-app player is not ready yet. Give it a moment.', 'error');
  }, [useIframeFallback, toast]);

  const togglePlay = useCallback(() => {
    if (elsewhere) { void driveRemote({ kind: isPlaying ? 'pause' : 'play' }).then((ok) => { if (ok) setIsPlaying(!isPlaying); }); return; }
    if (player) player.togglePlay(); else noLocalPlayer();
  }, [player, elsewhere, isPlaying, driveRemote, noLocalPlayer]);

  const nextTrack = useCallback(() => {
    if (elsewhere) { void driveRemote({ kind: 'next' }); return; }
    if (player) player.nextTrack(); else noLocalPlayer();
  }, [player, elsewhere, driveRemote, noLocalPlayer]);

  const prevTrack = useCallback(() => {
    if (elsewhere) { void driveRemote({ kind: 'previous' }); return; }
    if (player) player.previousTrack(); else noLocalPlayer();
  }, [player, elsewhere, driveRemote, noLocalPlayer]);

  const setVolumeLevel = useCallback((vol: number) => {
    if (elsewhere) { void driveRemote({ kind: 'volume', percent: vol * 100 }).then((ok) => { if (ok) setVolume(vol); }); return; }
    if (player) player.setVolume(vol).then(() => setVolume(vol));
    else setVolume(vol); // the level the player starts at when it connects
  }, [player, elsewhere, driveRemote, setVolume]);

  const seek = useCallback((positionMs: number) => {
    if (elsewhere) { void driveRemote({ kind: 'seek', positionMs }).then((ok) => { if (ok) setProgressMs(positionMs); }); return; }
    if (player) void player.seek(positionMs).then(() => setProgressMs(positionMs)); else noLocalPlayer();
  }, [player, elsewhere, driveRemote, noLocalPlayer]);

  const playHere = useCallback(async () => {
    if (!deviceId) return false;
    const ok = await controlPlayback({ kind: 'transfer', deviceId, play: true });
    if (ok) setElsewhere(null);
    return ok;
  }, [deviceId]);

  const logout = useCallback(() => {
    knownToken.current = null;
    setIsAuthenticated(false);
    setIsPremium(null);
    setAccountChecked(false);
    setFallbackOverride(null);
    setSdkError(null);
    setElsewhere(null);
    logoutSpotify();
  }, []);

  return (
    <Ctx.Provider value={{
      isAuthenticated, isPremium, isSDKReady, playerReady: !!deviceId, sdkError, player, deviceId,
      currentTrack, isPlaying, progressMs, durationMs, volume,
      useIframeFallback, setUseIframeFallback,
      elsewhere, playHere, seek,
      playUri, togglePlay, nextTrack, prevTrack, setVolumeLevel,
      logout
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSpotify() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSpotify must be used within SpotifyProvider');
  return c;
}

declare global {
  interface Window {
    Spotify: any;
    onSpotifyWebPlaybackSDKReady: () => void;
  }

  namespace Spotify {
    interface Track {
      uri: string;
      id: string | null;
      type: 'track' | 'episode' | 'ad';
      media_type: 'audio' | 'video';
      name: string;
      is_playable: boolean;
      album: {
        uri: string;
        name: string;
        images: { url: string }[];
      };
      artists: { uri: string; name: string }[];
    }
    interface PlaybackState {
      context: { uri: string; metadata: any };
      disallows: { pausing: boolean; peeking_next: boolean; peeking_prev: boolean; resuming: boolean; seeking: boolean; skipping_next: boolean; skipping_prev: boolean };
      paused: boolean;
      position: number;
      duration: number;
      track_window: { current_track: Track; previous_tracks: Track[]; next_tracks: Track[] };
    }
  }
}
