'use client';

import { useEffect, useRef, useState } from 'react';
import { Mark } from '@/components/brand/Mark';
import { MOTION_PREF_EVENT, REDUCE_MOTION_KEY } from '@/components/ui/MotionPreference';
import {
  CURSOR_EVENT,
  CURSOR_RING_WEIGHT_PX,
  cursorSpring,
  readCursorEnabled,
  readCursorPrefs,
  resolveCursorAccent,
  stepRing,
  type CursorPrefs,
} from '@/lib/ui/cursor';
import { useProject } from '@/lib/os/hooks';

type CursorMode = 'default' | 'action' | 'text' | 'grab' | 'view' | 'disabled' | 'help' | 'busy' | 'resize';

const MODES: readonly string[] = ['default', 'action', 'text', 'grab', 'view', 'disabled', 'help', 'busy', 'resize'];

const RESIZE_CURSORS = ['col-resize', 'ew-resize', 'row-resize', 'ns-resize', 'nesw-resize', 'nwse-resize', 'e-resize', 'w-resize', 'n-resize', 's-resize'];

// The busy ring's slow arc. Stepped nowhere — it's a spinner, it turns.
// Under reduced motion the component doesn't apply the animation at all.
const SPIN_CSS = `
  @keyframes mc-cursor-spin { to { transform: rotate(360deg); } }
  @keyframes mc-cursor-ripple { from { transform: scale(0.55); opacity: 0.9; } to { transform: scale(1.6); opacity: 0; } }
`;

function resolveMode(el: HTMLElement | null): CursorMode {
  if (!el) return 'default';

  // An explicit ask wins — but only a word the cursor actually knows;
  // a typo'd data-cursor falls through to inference instead of breaking.
  const explicit = el.closest('[data-cursor]') as HTMLElement | null;
  if (explicit) {
    const val = explicit.dataset.cursor ?? '';
    if (MODES.includes(val)) return val as CursorMode;
  }

  // A region that says it's busy speaks for everything inside it.
  if (el.closest('[aria-busy="true"]')) return 'busy';

  try {
    const style = window.getComputedStyle(el);
    if (style.cursor === 'pointer') {
      if (el.closest('[disabled], [aria-disabled="true"]')) return 'disabled';
      return 'action';
    }
    if (style.cursor === 'text') return 'text';
    if (style.cursor === 'grab' || style.cursor === 'grabbing') return 'grab';
    if (style.cursor === 'help') return 'help';
    if (style.cursor === 'not-allowed') return 'disabled';
    if (RESIZE_CURSORS.includes(style.cursor)) return 'resize';
  } catch {}

  if (el.closest('[draggable="true"]')) {
    if (el.closest('[disabled], [aria-disabled="true"]')) return 'disabled';
    return 'grab';
  }
  if (el.closest('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]')) return 'text';

  const actionable = el.closest('a, button, [role="button"], [role="link"], select, label[for], [data-cursor-hover]');
  if (actionable) {
    if (actionable.matches('[disabled], [aria-disabled="true"]') || actionable.closest('[disabled], [aria-disabled="true"]')) return 'disabled';
    return 'action';
  }
  if (el.closest('img, video')) return 'view';

  return 'default';
}

/** "Reduce motion" as the cursor hears it: the stored word wins, the OS speaks when no word is stored. */
function readReducedMotion(): boolean {
  try {
    const p = localStorage.getItem(REDUCE_MOTION_KEY);
    if (p === 'on') return true;
    if (p === 'off') return false;
  } catch {}
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [clicking, setClicking] = useState(false);
  const [mode, setMode] = useState<CursorMode>('default');
  const [enabled, setEnabled] = useState(false);
  const [prefs, setPrefs] = useState<CursorPrefs>(() => readCursorPrefs());
  const [reduced, setReduced] = useState(false);
  const [typing, setTyping] = useState(false);
  const { activeProject } = useProject();

  useEffect(() => {
    const evaluate = () => {
      const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const on = finePointer && readCursorEnabled();
      setEnabled(on);
      setPrefs(readCursorPrefs());
      document.body.classList.toggle('custom-cursor-active', on);
    };
    evaluate();
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    mq.addEventListener?.('change', evaluate);
    window.addEventListener(CURSOR_EVENT, evaluate);
    return () => {
      mq.removeEventListener?.('change', evaluate);
      window.removeEventListener(CURSOR_EVENT, evaluate);
      document.body.classList.remove('custom-cursor-active');
    };
  }, []);

  useEffect(() => {
    const read = () => setReduced(readReducedMotion());
    read();
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    mq.addEventListener?.('change', read);
    window.addEventListener(MOTION_PREF_EVENT, read);
    return () => {
      mq.removeEventListener?.('change', read);
      window.removeEventListener(MOTION_PREF_EVENT, read);
    };
  }, []);

  // Hide-while-typing: the dot fades while keys land in a field, and
  // returns on blur or after a quiet beat. Input events, not keydown, so
  // paste/IME/dictation count too.
  useEffect(() => {
    if (!enabled || !prefs.hideWhileTyping) return; // `faded` is gated on the pref, so no reset needed
    let timer = 0;
    const onInput = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest?.('input, textarea, [contenteditable="true"]')) return;
      setTyping(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTyping(false), 1200);
    };
    const onBlur = () => setTyping(false);
    // Bubble phase, so React has read the field before this changes state (see the island's listener in EcosystemTaskbar).
    document.addEventListener('input', onInput);
    document.addEventListener('focusout', onBlur, true);
    return () => { document.removeEventListener('input', onInput); document.removeEventListener('focusout', onBlur, true); window.clearTimeout(timer); };
  }, [enabled, prefs.hideWhileTyping]);

  // Position/velocity live in refs, not state — clicking flips `clicking`
  // state on every mousedown/up, and if that were a dependency here the
  // whole rAF loop would tear down and rebuild, resetting mx/my/rx/ry to
  // 0,0 and visibly snapping the cursor to the top-left corner on every
  // click before the next mousemove arrived to correct it.
  const posRef = useRef({ mx: 0, my: 0, rx: 0, ry: 0, vx: 0, vy: 0, hasMoved: false, angle: 0, lastMoveAt: 0 });
  const clickingRef = useRef(false);
  useEffect(() => { clickingRef.current = clicking; }, [clicking]);
  const prefsRef = useRef(prefs);
  useEffect(() => { prefsRef.current = prefs; }, [prefs]);
  const reducedRef = useRef(reduced);
  useEffect(() => { reducedRef.current = reduced; }, [reduced]);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let running = false;
    let lastTs = 0;
    let lastTarget: EventTarget | null = null;

    const tick = (ts: number) => {
      const p = posRef.current;
      const dt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const snap = reducedRef.current || prefsRef.current.trail === 0;
      if (snap) {
        p.rx = p.mx; p.ry = p.my; p.vx = 0; p.vy = 0;
      } else {
        const spring = cursorSpring(prefsRef.current.trail);
        // Substep a long frame so the spring stays stable through it.
        const steps = Math.max(1, Math.min(3, Math.ceil(dt / (1 / 60))));
        const ring = { x: p.rx, y: p.ry, vx: p.vx, vy: p.vy };
        for (let i = 0; i < steps; i++) stepRing(ring, p.mx, p.my, dt / steps, spring);
        p.rx = ring.x; p.ry = ring.y; p.vx = ring.vx; p.vy = ring.vy;
      }
      const isClicking = clickingRef.current;

      const pressShrink = prefsRef.current.press === 'shrink';
      if (dotRef.current) {
        dotRef.current.style.transform = `translate(${p.mx}px, ${p.my}px) translate(-50%, -50%) ${isClicking && pressShrink ? 'scale(0.6)' : 'scale(1)'}`;
      }
      if (ringRef.current) {
        // Velocity stretch: the plain round rings lean into fast travel a
        // little and settle as they arrive. Labelled and shaped rings
        // (DRAG/VIEW/?, the grab square) keep their posture.
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 40) p.angle = Math.atan2(p.vy, p.vx);
        const stretch = !snap && prefsRef.current.stretch && (mode === 'default' || mode === 'action')
          ? Math.min(0.3, speed / 9000)
          : 0;
        const lean = stretch > 0.01
          ? ` rotate(${p.angle}rad) scale(${1 + stretch}, ${1 - stretch * 0.45})`
          : '';
        ringRef.current.style.transform = `translate(${p.rx}px, ${p.ry}px) translate(-50%, -50%)${lean} ${isClicking && pressShrink ? 'scale(0.82)' : 'scale(1)'}`;
      }

      // Idle pause: once the ring has settled and the pointer has been
      // still for ~2s, stop burning frames until the next move. A hidden
      // tab pauses too; coming back resumes on the next move.
      const settled = Math.abs(p.mx - p.rx) < 0.1 && Math.abs(p.my - p.ry) < 0.1 && Math.hypot(p.vx, p.vy) < 5;
      if (document.hidden || (settled && ts - p.lastMoveAt > 2000)) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running) return;
      running = true;
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      const p = posRef.current;
      p.mx = e.clientX;
      p.my = e.clientY;
      p.lastMoveAt = performance.now();
      if (!p.hasMoved) {
        p.rx = e.clientX;
        p.ry = e.clientY;
        p.hasMoved = true;
      }
      setVisible(true);
      // The mode is a property of what the pointer is over, not of every
      // pixel it crosses: resolve only when the target actually changes.
      if (e.target !== lastTarget) {
        lastTarget = e.target;
        const next = resolveMode(e.target as HTMLElement);
        setMode(prev => (next === prev ? prev : next));
      }
      start();
    };
    const onLeave = () => setVisible(false);
    const onEnter = () => setVisible(true);
    const onDown = () => setClicking(true);
    const onUp = () => setClicking(false);
    const onVisibility = () => { if (!document.hidden) start(); };

    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('visibilitychange', onVisibility);

    start();

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(raf);
      running = false;
    };
  }, [enabled, mode]);

  if (!enabled) return null;

  const size = prefs.size;
  const accentVar = resolveCursorAccent(prefs.colour, prefs.customColour, activeProject?.accent_color);
  const weight = CURSOR_RING_WEIGHT_PX[prefs.ringWeight];
  const faded = typing && prefs.hideWhileTyping;
  const isText = mode === 'text';
  const showDot = prefs.style !== 'ring' || isText;
  const showRing = prefs.style !== 'dot';
  const pixelDot = prefs.style === 'pixel' && !isText;

  const dotColor = mode === 'action' || mode === 'grab' ? accentVar : mode === 'disabled' ? '#ff5c5c' : 'var(--fg)';

  const ring = (() => {
    const px = (n: number) => Math.round(n * size);
    switch (mode) {
      case 'action': return { width: px(48), height: px(48), border: `${weight}px solid ${accentVar}`, radius: '50%', bg: clicking ? `color-mix(in srgb, ${accentVar} 28%, transparent)` : 'rgba(var(--ink-rgb), 0.08)', backdrop: 'var(--blur-sm)', spin: false };
      case 'grab': return { width: px(36), height: px(36), border: `${weight + 0.5}px solid ${accentVar}`, radius: '8px', bg: 'rgba(var(--ink-rgb), 0.15)', backdrop: 'var(--blur-sm)', spin: false };
      case 'view': return { width: px(60), height: px(60), border: '1px solid rgba(var(--ink-rgb), 0.4)', radius: '50%', bg: 'rgba(var(--scrim-rgb), 0.2)', backdrop: 'var(--blur-sm)', spin: false };
      case 'help': return { width: px(42), height: px(42), border: `${weight}px dotted ${accentVar}`, radius: '50%', bg: 'rgba(var(--ink-rgb), 0.05)', backdrop: 'none', spin: false };
      case 'disabled': return { width: px(30), height: px(30), border: '1.5px solid var(--danger)', radius: '50%', bg: 'rgba(var(--danger-rgb), 0.1)', backdrop: 'none', spin: false };
      case 'busy': return { width: px(34), height: px(34), border: '1.5px solid rgba(var(--ink-rgb), 0.15)', radius: '50%', bg: 'transparent', backdrop: 'none', spin: true };
      case 'resize': return { width: px(48), height: px(22), border: '1.5px solid rgba(var(--ink-rgb), 0.35)', radius: '999px', bg: 'rgba(var(--ink-rgb), 0.05)', backdrop: 'none', spin: false };
      case 'text': return { width: 0, height: 0, border: '1px solid transparent', radius: '50%', bg: 'transparent', backdrop: 'none', spin: false };
      default: return { width: px(clicking ? 24 : 34), height: px(clicking ? 24 : 34), border: '1.5px solid rgba(var(--ink-rgb), 0.3)', radius: '50%', bg: clicking ? 'rgba(var(--ink-rgb), 0.1)' : 'transparent', backdrop: 'none', spin: false };
    }
  })();

  // Small sizes keep legible floors: the label shrinks to 9px and leaves
  // the grab ring below 0.6x, the dot never under 5px.
  const label = !prefs.labels || (mode === 'grab' && size < 0.6) ? '' : mode === 'grab' ? 'DRAG' : mode === 'view' ? 'VIEW' : mode === 'help' ? '?' : '';
  const labelSize = Math.max(9, Math.round(11 * size));
  const dotSize = Math.max(5, Math.round((clicking && prefs.press === 'shrink' ? 6 : 8) * size));
  const pixelSize = Math.max(8, Math.round(16 * size));
  const transition = reduced
    ? 'none'
    : 'width var(--dur) var(--ease-expo), height var(--dur) var(--ease-expo), border-color var(--dur), border-radius var(--dur), background var(--dur), opacity var(--dur-slow)';

  return (
    <>
      <style>{SPIN_CSS}</style>
      {showDot && (
        <div aria-hidden
          ref={dotRef}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: pixelDot ? pixelSize : isText ? 2 : dotSize,
            height: pixelDot ? pixelSize : isText ? Math.round(20 * size) : dotSize,
            borderRadius: isText ? 1 : '50%',
            background: pixelDot ? 'transparent' : dotColor,
            pointerEvents: 'none',
            zIndex: 99999,
            // A halo in the page's own colour, not a blend mode: `difference` inverts against the page, so on a light theme the
            // dark dot came out light-on-light and the accent turned blue. The tokens follow the theme; the halo keeps the dot
            // readable over any surface (an image, a dark card on a light page). The pixel mark needs no halo — it is drawn
            // in the theme's own tokens already.
            boxShadow: isText || pixelDot ? 'none' : '0 0 0 1.5px var(--bg)',
            opacity: visible && !faded ? 1 : 0,
            transition: reduced ? 'none' : 'width var(--dur-med) var(--ease-expo), height var(--dur-med) var(--ease-expo), background var(--dur), border-radius var(--dur-med), opacity var(--dur-slow)',
            willChange: 'transform, width, height',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {pixelDot && <Mark size={pixelSize} title="" />}
        </div>
      )}
      {showRing && (
        <div aria-hidden
          ref={ringRef}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: ring.width,
            height: ring.height,
            borderRadius: ring.radius,
            border: ring.border,
            background: ring.bg,
            backdropFilter: ring.backdrop,
            WebkitBackdropFilter: ring.backdrop,
            pointerEvents: 'none',
            zIndex: 99998,
            opacity: visible && !faded && ring.width > 0 ? 1 : 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition,
            willChange: 'transform, width, height',
          }}
        >
          {ring.spin && !reduced ? (
            <span style={{ position: 'absolute', inset: -1.5, borderRadius: '50%', border: '1.5px solid transparent', borderTopColor: accentVar, animation: 'mc-cursor-spin 0.9s linear infinite', pointerEvents: 'none' }} />
          ) : null}
          {prefs.press === 'ripple' && clicking && !reduced ? (
            <span key="ripple" style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `${weight}px solid ${accentVar}`, animation: 'mc-cursor-ripple var(--dur-slower) var(--ease-expo) forwards', pointerEvents: 'none' }} />
          ) : null}
          {label && (
            <span style={{ fontSize: labelSize, letterSpacing: 'var(--caps-track)', fontWeight: 700, color: mode === 'grab' ? 'rgba(var(--fg-rgb), 0.95)' : 'rgba(var(--fg-rgb), 0.7)', fontFamily: 'var(--mono, monospace)', pointerEvents: 'none' }}>{label}</span>
          )}
        </div>
      )}
    </>
  );
}
