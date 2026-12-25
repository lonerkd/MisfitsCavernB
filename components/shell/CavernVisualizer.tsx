'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { AudioLines, Disc, Maximize2, Minimize2, Pause, PictureInPicture2, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { blendCaves, hash, makeCave, seedOf, type Cave, type ZoneSegment } from '@/lib/cavern/cave';
import { journeyCarvings, journeyFireflies, journeyLength, journeyPace, journeyTarget, journeyTint, journeyZones, needsResync, originFor, sectionAt, songFraction, type Journey, type JourneyStatus } from '@/lib/cavern/journey';
import { useJourney } from '@/lib/cavern/useJourney';
import { asLight, dominantColour, WARM, type Rgb } from '@/lib/cavern/palette';
import { guideInput, heightOf, isAuto, newRunner, NO_INPUT, stepRunner, type Input, type Runner } from '@/lib/cavern/runner';
import { createBeatTracker, createTempoTracker, paceForTempo, smoothLevel, SILENT, type Levels } from '@/lib/cavern/audio';
import { captureSupported, startCapture, CaptureError, type Capture } from '@/lib/cavern/capture';
import { useToast } from '@/components/ui/Toast';
import { makeSpores, stepSpores, type Spore } from '@/lib/cavern/spores';
import { BURST_LIFE, drawScene, RUNNER_AT, type BurstMote } from './cavernScene';
import { ScrollingTitle } from '@/components/ui/ScrollingTitle';
import { IconButton } from '@/components/ui/IconButton';
import v from './visualizer.module.css';

const mmss = (ms: number) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

/** A mouse that has stopped moving this long lets go: a pointer left resting over the cave must not steer it for ever (or keep the autopilot off). */
const HOVER_REST_MS = 2000;

interface Props {
  onClose: () => void;
  /** Shrink to the corner and keep going. Without it, Escape closes. */
  onMinimise?: () => void;
  /** From the corner window back to full screen. */
  onExpand?: () => void;
  /** `mini` is the small window in the corner: no key is taken, the pointer still steers it, and it stays while you work. */
  variant?: 'full' | 'mini';
}

/**
 * The cavern, full screen or in the corner: a traveller with a lantern walks and runs through an endless cave painted in light, seen
 * from the side. Right runs faster, left slower, up leaps, down crouches. (The first-person Dive that used to sit beside it was
 * removed on 2026-11-18: grey tiles falling down a square shaft, unrelated to the place.)
 * Steer with the arrow keys or WASD, or with the pointer: a mouse steers by **hovering** over the cave (no click, nothing is
 * captured, moving off it lets go), a finger by holding. Left alone for a few seconds it carries on by itself, and any input
 * hands it back without a jerk. It can die — teeth, a ceiling met at speed, a passage it did not duck for — whoever is
 * steering, the autopilot included; a death is only a moment: the figure falls in a breath of spores and is back on the
 * last safe ground, the song and the journey carrying on.
 *
 * It follows the player: the cave is seeded from the song (the same song, the same cave), the light takes the cover's colour, and it
 * slows to a stroll when the music pauses. Nothing on the screen explains any of this — no status lines, no narration, no
 * buttons but the player's and the window's. Reduced-motion draws one still frame. Escape minimises (or closes); the
 * fullscreen button is the browser's fullscreen on top of this, and leaving it never closes the cave.
 */
export function CavernVisualizer({ onClose, onMinimise, onExpand, variant = 'full' }: Props) {
  const { currentTrack, isPlaying, progressMs, durationMs, togglePlay, nextTrack, prevTrack, seek } = useSpotify();
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const playing = useRef(isPlaying);
  useEffect(() => { playing.current = isPlaying; }, [isPlaying]);
  // The project's journey (its scenes, read by mood) and where the song is, for the loop to read without re-rendering it. The song's
  // progress arrives every few seconds, so the loop carries it forward by the clock between updates.
  const { journey, status, scripts, scriptId, chooseScript } = useJourney();
  const feed = useRef<{ journey: Journey | null; status: JourneyStatus; ms: number; dur: number; at: number }>({ journey: null, status: 'no-project', ms: 0, dur: 0, at: 0 });
  useEffect(() => { feed.current.journey = journey; feed.current.status = status; }, [journey, status]);
  useEffect(() => { feed.current.ms = progressMs; feed.current.dur = durationMs; feed.current.at = performance.now(); }, [progressMs, durationMs]);
  const mini = variant === 'mini';
  // The player's callbacks change identity whenever playback does (and the parent passes inline callbacks): the fullscreen and key
  // handlers read the latest through refs, so re-rendering never re-runs them.
  const latest = useRef({ onClose, onMinimise, togglePlay, mini });
  useEffect(() => { latest.current = { onClose, onMinimise, togglePlay, mini }; }, [onClose, onMinimise, togglePlay, mini]);
  const [idle, setIdle] = useState(false);
  const wake = useCallback(() => setIdle(false), []);

  // Controls and the pointer fade after a few still seconds, so the cave has the screen (full screen only).
  useEffect(() => {
    if (idle || mini) return;
    const t = setTimeout(() => setIdle(true), 3500);
    return () => clearTimeout(t);
  }, [idle, mini]);

  // Fullscreen is the browser's, on top of this overlay (which already covers the window): a button turns it on and off, and leaving
  // it by Escape or the browser's own control leaves the cave where it was.
  const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const [fs, setFs] = useState(false);
  const toggleFullscreen = useCallback(() => {
    const el = root.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void el.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const el = root.current;
    const onFs = () => setFs(document.fullscreenElement === el);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement === el) void document.exitFullscreen().catch(() => {});
    };
  }, []);
  // A small window in the corner is never fullscreen.
  useEffect(() => { if (mini && document.fullscreenElement === root.current) void document.exitFullscreen().catch(() => {}); }, [mini]);

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (latest.current.mini) return; // the corner window takes no key: the work under it keeps them all
      const typing = e.target instanceof HTMLElement && e.target.closest('button, input, select, textarea, a');
      if (e.key === 'Escape') (latest.current.onMinimise ?? latest.current.onClose)();
      // Space plays or pauses, unless a control has focus: then Space is that control's own key (a second action would also run).
      else if (e.key === ' ' && !typing) { e.preventDefault(); latest.current.togglePlay(); }
      else if ((e.key === 'f' || e.key === 'F') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFullscreen();
      setIdle(false);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [toggleFullscreen]);

  // The world the loop reads: the cave and its seed, the runner, the dive, the light's colour, the held keys. Refs, so a re-render
  // never restarts the loop or the run.
  const trackId = (currentTrack as { id?: string } | null)?.id ?? currentTrack?.name ?? 'cavern';
  const art = currentTrack?.album?.images?.[0]?.url;
  const world = useRef<{
    seed: number; cave: Cave; far: Cave; mid: Cave; runner: Runner | null; tint: Rgb; cover: Rgb; input: Input;
    /** The journey's layout in the cave: the key it was built for, where the song's start sits in x, the sections as zones, and when it was last rebuilt. */
    jkey: string; origin: number; zones: ZoneSegment[] | undefined; resyncedAt: number;
    guide: Input | null; aimedAt: number; mouse: boolean; want: number; settleFrom: number | null;
    /** A death's breath of spores, still drifting: the scene's motes, with the velocities only the loop needs. */
    burst: (BurstMote & { vx: number; vy: number })[];
  }>({
    seed: seedOf(trackId), cave: makeCave(seedOf(trackId)), far: makeCave(seedOf(trackId) + 101), mid: makeCave(seedOf(trackId) + 202), runner: null,
    tint: WARM, cover: WARM, jkey: '', origin: 0, zones: undefined, resyncedAt: -1e9, input: NO_INPUT, guide: null, aimedAt: 0, mouse: false, want: seedOf(trackId), settleFrom: null, burst: [],
  });
  useEffect(() => { world.current.want = seedOf(trackId); }, [trackId]);

  const kick = useRef<() => void>(() => {});

  // Listening (opt-in): the person shares a tab's or the screen's sound and the cave hears it. Nothing is recorded or sent; the beat
  // lights the cave, the tempo sets the runner's pace, and with no sound the cave is simply calm. Spotify's own analysis is closed to
  // new apps, so this is the beat source.
  const { toast } = useToast();
  const listen = useRef<{ cap: Capture | null; lv: Levels; pulse: number; bpm: number | null }>({ cap: null, lv: SILENT, pulse: 0, bpm: null });
  const [listening, setListening] = useState(false);
  const stopListening = useCallback(() => {
    listen.current.cap?.stop();
    listen.current = { cap: null, lv: SILENT, pulse: 0, bpm: null };
    setListening(false);
    kick.current();
  }, []);
  const toggleListening = useCallback(async () => {
    if (listen.current.cap) { stopListening(); return; }
    try {
      const cap = await startCapture();
      cap.onEnded(stopListening);
      listen.current = { cap, lv: SILENT, pulse: 0, bpm: null };
      setListening(true);
    } catch (e) {
      toast(e instanceof CaptureError ? e.message : 'Could not start listening.', 'error');
    }
  }, [stopListening, toast]);
  useEffect(() => () => { listen.current.cap?.stop(); }, []);

  // The light takes the cover's colour. A cover the browser will not let us read (cross-origin) leaves the warm default.
  useEffect(() => {
    if (!art) { world.current.cover = WARM; return; }
    let on = true;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const g = c.getContext('2d'); if (!g) return;
        g.drawImage(img, 0, 0, 32, 32);
        if (on) world.current.cover = asLight(dominantColour(g.getImageData(0, 0, 32, 32).data));
      } catch { /* tainted: keep the default */ }
    };
    img.src = art;
    return () => { on = false; };
  }, [art]);

  // Steering: the arrow keys or WASD. A slider or text box keeps its own arrows; the corner window takes none.
  useEffect(() => {
    const keys: Record<string, keyof Input> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const own = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest('input, select, textarea');
    const set = (e: KeyboardEvent, on: boolean) => {
      const k = keys[e.key];
      if (!k || latest.current.mini || own(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      world.current.input = { ...world.current.input, [k]: on };
    };
    const down = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    const clear = () => { world.current.input = NO_INPUT; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); };
  }, []);

  // The pointer. A mouse steers by hovering: where it is over the cave is where the figure goes, with no click, no pointer lock and
  // no capture, so it is still a normal pointer for the controls and for leaving. Moving off the cave (onto a control, out of the
  // window) lets go, and so does resting still for a couple of seconds. A finger or pen guides while it is held.
  const aimAt = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const W = world.current, rect = e.currentTarget.getBoundingClientRect(), r = W.runner;
    W.mouse = e.pointerType === 'mouse';
    W.aimedAt = performance.now();
    if (r) W.guide = guideInput(((e.clientX - rect.left) - rect.width * RUNNER_AT) / rect.height, ((e.clientY - rect.top) - r.y * rect.height) / rect.height);
  }, []);
  const letGo = useCallback(() => { world.current.guide = null; }, []);

  const miniText = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const W = world.current;
    const AHEAD = 3;
    let w = 0, h = 0;
    let energy = playing.current ? 1 : 0.15; // eases between alive and asleep
    let t = 0, last = performance.now(), raf = 0, shown = 0;
    W.runner = newRunner(W.cave, 0);
    let spores: Spore[] = makeSpores(70, W.cave, 0, AHEAD, W.seed);
    const tracker = createBeatTracker(), tempo = createTempoTracker();
    const size = () => {
      w = c.clientWidth; h = c.clientHeight;
      // Spend pixels carefully: a big screen at a high pixel ratio is drawn at fewer pixels rather than at a stutter.
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / Math.max(1, w * h))));
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const font = getComputedStyle(c).fontFamily || 'sans-serif';
    // The window changes size when the cave goes to the corner and back, not only when the browser is resized.
    const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
    if (watcher) watcher.observe(c); else window.addEventListener('resize', size);
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const r0 = W.runner!;
      // The journey: where the song is (carried forward by the clock between updates), how long the journey is in the cave, and the x the
      // song says the cave should be at.
      const F = feed.current;
      const frac = F.journey ? songFraction(F.ms + (playing.current ? now - F.at : 0), F.dur) : null;
      const length = F.journey && frac !== null ? journeyLength(F.journey, F.dur) : 0;
      // Held still, the cave is anchored at the start of the song's present scene, so its heading and fireflies are in view.
      const held = reduce && F.journey && frac !== null ? sectionAt(F.journey, frac) : null;
      const jkey = F.journey && frac !== null ? `${F.journey.key}@${Math.round(F.dur / 1000)}${held ? `#${held.index}` : ''}` : '';
      const lost = !reduce && jkey !== '' && jkey === W.jkey && now - W.resyncedAt > 3000 && needsResync(r0.x, journeyTarget(frac!, length, W.origin));
      // A new song: a new cave, blended in beyond the edge of the screen so nothing pops.
      if (W.want !== W.seed || jkey !== W.jkey || lost) {
        // Held still, nothing scrolls in: the new cave has to begin behind the screen.
        const from = reduce ? r0.x - (w / h) - 6 : r0.x + (w / h) * (1 - RUNNER_AT) + 1;
        const newSong = W.want !== W.seed;
        // With a journey the song's start is placed so the song's present moment falls where the new cave begins: a song joined or sought
        // mid-way starts there, and the figure is not sent chasing a section far behind.
        W.origin = !jkey ? 0 : held ? originFor(r0.x, held.section.from, length) : originFor(from, frac!, length);
        W.zones = jkey ? journeyZones(F.journey!, length, W.origin) : undefined;
        W.jkey = jkey; W.resyncedAt = now;
        W.cave = blendCaves(W.cave, makeCave(W.want, W.zones), from, 5);
        W.far = blendCaves(W.far, makeCave(W.want + 101), from, 5);
        W.mid = blendCaves(W.mid, makeCave(W.want + 202), from, 5);
        W.seed = W.want;
        W.settleFrom = from + 5 + 0.5;
        if (reduce) W.runner = newRunner(W.cave, r0.x); // stand it on the new floor
        if (newSong) {
          spores = makeSpores(70, W.cave, r0.x, AHEAD, W.seed);
        }
      }
      // Once a layer has left the blend fully behind the camera, it is just the new cave again (not a chain of blends).
      if (W.settleFrom !== null) {
        const aspect = w / h;
        const behind = (par: number) => par * r0.x - RUNNER_AT * aspect > W.settleFrom!;
        if (behind(1)) W.cave = makeCave(W.seed, W.zones);
        if (behind(0.6)) W.mid = makeCave(W.seed + 202);
        if (behind(0.3)) { W.far = makeCave(W.seed + 101); W.settleFrom = null; }
      }
      // The light: the scene's mood colour over the cover's, following the figure through the journey.
      if (jkey) W.tint = journeyTint(F.journey!, Math.min(1, Math.max(0, (r0.x - W.origin) / length)), W.cover);
      else W.tint = W.cover;
      // A mouse left resting over the cave lets go.
      if (W.mouse && W.guide && now - W.aimedAt > HOVER_REST_MS) W.guide = null;
      energy += ((playing.current ? 1 : 0.15) - energy) * Math.min(1, dt * 1.5);
      // What the cave hears: smoothed levels, a pulse on each beat, and the tempo the beats agree on. Silence (or no share) is a calm cave.
      const L = listen.current;
      if (L.cap && L.cap.hearing()) {
        const raw = L.cap.read();
        const smooth = (a: number, b: number) => smoothLevel(a, b, dt);
        L.lv = { bass: smooth(L.lv.bass, raw.bass), mid: smooth(L.lv.mid, raw.mid), treble: smooth(L.lv.treble, raw.treble), level: smooth(L.lv.level, raw.level) };
        L.pulse = tracker.update(raw.bass, dt);
        if (L.pulse === 1) L.bpm = tempo.beat(now / 1000) ?? L.bpm;
      } else if (L.lv.level > 0 || L.pulse > 0) {
        L.lv = SILENT; L.pulse = 0; L.bpm = null; tempo.reset();
      }
      const beatPace = paceForTempo(L.bpm);
      t += dt * (0.25 + energy * 0.75);
      if (!reduce) {
        // While the person steers, the journey's pace band narrows: the song owns the map, the hands own the figure.
        W.runner = stepRunner(r0, dt, W.guide ?? W.input, W.cave, playing.current, (jkey ? journeyPace(r0.x, journeyTarget(frac!, length, W.origin), !isAuto(r0)) : 1) * beatPace);
        spores = stepSpores(spores, W.cave, W.runner.x, AHEAD, dt, W.seed);
        // A death just happened: a breath of spores off the figure where it fell, drifting and fading.
        const r1 = W.runner;
        if (r1.death && !r0.death) {
          const n = r1.deaths * 131 + 17;
          for (let i = 0; i < 16; i++) {
            const a = hash(n + i, W.seed) * 6.283, sp = 0.15 + hash(n + i, W.seed + 1) * 0.55;
            W.burst.push({ x: r1.x, y: r1.y - heightOf(r1) * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.25, age: 0, size: 1 + hash(n + i, W.seed + 2) * 2 });
          }
        }
        if (W.burst.length) {
          for (const m of W.burst) { m.age += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 0.3 * dt; }
          W.burst = W.burst.filter((m) => m.age < BURST_LIFE);
        }
      }
      const r = W.runner!;
      drawScene(ctx, w, h, { cave: W.cave, far: W.far, mid: W.mid, runner: r, t, energy, tint: W.tint, spores, seed: W.seed, level: listen.current.lv.level, bass: listen.current.lv.bass, pulse: listen.current.pulse, burst: W.burst, font, carvings: jkey ? journeyCarvings(F.journey!, length, W.origin) : undefined, fireflies: jkey ? journeyFireflies(F.journey!, length, W.origin) : undefined, still: reduce });
      const tally = `${Math.round(r.x * 3).toLocaleString()} m in`;
      if (now - shown > 500) {
        shown = now;
        if (miniText.current) miniText.current.textContent = tally;
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    kick.current = () => { if (reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } };
    return () => { cancelAnimationFrame(raf); kick.current = () => {}; if (watcher) watcher.disconnect(); else window.removeEventListener('resize', size); };
  }, []);

  // Reduced motion runs no loop, so the still picture is drawn again when what it shows changes: the journey, or the scene the song is in.
  const scene = journey && durationMs > 0 ? sectionAt(journey, progressMs / durationMs).index : -1;
  useEffect(() => { kick.current(); }, [journey, durationMs, scene]);

  const pct = durationMs ? Math.min(100, (progressMs / durationMs) * 100) : 0;
  const fade = idle ? `${v.fade} ${v.faded}` : v.fade;
  const trackLine = currentTrack?.name ?? 'Nothing playing';

  return createPortal(
    <div
      ref={root}
      {...(mini ? { role: 'region', 'aria-label': 'Cavern, in the corner' } : { role: 'dialog', 'aria-modal': true, 'aria-label': 'Cavern visualizer' })}
      onMouseMove={wake} onTouchStart={wake} onClick={wake}
      className={`${v.root} ${mini ? v.mini : ''} ${idle && !mini ? v.idle : ''}`}
    >
      <canvas
        ref={canvas} aria-hidden className={v.canvas}
        onPointerDown={(e) => { if (e.pointerType !== 'mouse') e.currentTarget.setPointerCapture?.(e.pointerId); aimAt(e); }}
        onPointerMove={(e) => { if (e.pointerType === 'mouse' || world.current.guide) aimAt(e); }}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') letGo(); }}
        onPointerCancel={letGo}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') letGo(); }}
      />
      {mini ? (
        <div className={v.miniBar}>
          <IconButton label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay} className={v.miniBtn}>{isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}</IconButton>
          <span className={v.miniTitle}><ScrollingTitle text={trackLine} /><span ref={miniText} className={v.miniTally} /></span>
          {onExpand && <IconButton label="Open the cavern full screen" title="Full screen" onClick={onExpand} className={v.miniBtn}><Maximize2 size={14} /></IconButton>}
          <IconButton label="Close the cavern" title="Close" onClick={onClose} className={v.miniBtn}><X size={14} /></IconButton>
        </div>
      ) : (
        <>
          {scripts && scripts.length > 1 && (
            <label className={`${v.scripts} ${fade}`}>
              <span>Journey script</span>
              <select value={scriptId ?? ''} onChange={(e) => chooseScript(e.target.value)} className={v.select}>
                {scripts.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
          )}
          {journey && (
            <ol className="sr-only" aria-label="Scenes along the cave">
              {journey.sections.map((s) => <li key={s.number}>{s.heading}{s.cast?.length ? `: ${s.cast.join(', ')}` : ''}</li>)}
            </ol>
          )}
          <div className={`${v.corner} ${fade}`}>
            {canFullscreen && <IconButton label={fs ? 'Leave fullscreen' : 'Fullscreen'} aria-pressed={fs} title={fs ? 'Leave fullscreen (F)' : 'Fullscreen (F)'} onClick={toggleFullscreen} className={v.btn}>{fs ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</IconButton>}
            {captureSupported() && <IconButton label={listening ? 'Stop listening to the music' : 'Let the cave hear the music'} aria-pressed={listening} title={listening ? 'Stop listening' : 'Share a tab or the screen with audio, and the cave moves to the beat'} onClick={toggleListening} className={v.btn}><AudioLines size={20} /></IconButton>}
            {onMinimise && <IconButton label="Minimise to the corner" title="Keep it in the corner while you work (Esc)" onClick={onMinimise} className={v.btn}><PictureInPicture2 size={20} /></IconButton>}
            <IconButton label="Close the visualizer" title="Close" onClick={onClose} className={v.btn}><X size={20} /></IconButton>
          </div>
          <div className={`${v.bar} ${fade}`}>
            <div className={v.row}>
              {art ? <Image src={art} alt="" width={64} height={64} className={v.art} /> : <div className={v.art}><Disc size={28} /></div>}
              <div className={v.meta}>
                <ScrollingTitle text={trackLine} className={v.title} />
                <div className={v.artist}>{currentTrack?.artists.map((a) => a.name).join(', ') ?? 'Start a song from the player or Spotify.'}</div>
              </div>
              <IconButton label="Previous track" onClick={prevTrack} className={v.btn}><SkipBack size={20} /></IconButton>
              <IconButton label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay} className={`${v.btn} ${v.btnMain}`}>{isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</IconButton>
              <IconButton label="Next track" onClick={nextTrack} className={v.btn}><SkipForward size={20} /></IconButton>
            </div>
            <div className={v.seek}>
              <span>{mmss(progressMs)}</span>
              <input type="range" aria-label="Seek" min={0} max={Math.max(1, durationMs)} value={Math.min(progressMs, durationMs || 0)} disabled={!durationMs} onChange={(e) => seek(Number(e.target.value))} className={v.range} />
              <span>{mmss(durationMs)}</span>
            </div>
            <div aria-hidden className={v.progress} style={{ width: `${pct}%` }} />
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
