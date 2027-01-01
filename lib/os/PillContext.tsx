'use client';

import type { PillSlot } from '@/lib/island/slots';
import { resolveContextSource, type ContextSource } from '@/lib/island/keymap';
import { isEditable } from '@/lib/island/mode';
import { overlayDepth } from '@/lib/os/overlayStack';
import { pressHaptic } from '@/lib/os/haptic';
import React, { createContext, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

// ─────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────

export interface PillField {

  label: string;

  value: string;

  color?: string;
}

export interface PillToggle {
  id: string;
  label: string;
  active: boolean;

  onToggle: () => void;
}

export interface PillAction {
  id: string;
  label: string;
  /** Which fixed deck key this contextual action takes (People is always Y…); without one it fills a free key. */
  slot?: PillSlot;
  onClick: () => void;
}

/**
 * A switching verb a stage may publish: go to a place (the brain's next-up
 * jump). It is not a control over the page, so it carries no slot key —
 * the deck's letter keys belong to contextual zone controls, and a jump is
 * pressed, or reached with the arrows and Enter.
 */
export interface PillJump {
  id: string;
  label: string;
  onClick: () => void;
}

interface PillAmbient {
  module: string;
  title?: string;
  fields?: PillField[];
  accent?: string;
}

/**
 * What a whole page (a stage) may tell the island: ambient state and
 * switching jumps, never direct controls (owner, 2026-12-11: the island
 * switches, workflows control). `toggles`/`actions` are `never` here so a
 * stage carrying a remote control is a type error, not a review catch.
 */
export interface PillStageDescriptor extends PillAmbient {
  jumps?: PillJump[];
  toggles?: never;
  actions?: never;
}

/**
 * What a hovered/focused thing (a zone) may tell the island: ambient state
 * plus the controls that act on that thing, in context. This is the only
 * descriptor that may carry toggles/actions.
 */
export interface PillZoneDescriptor extends PillAmbient {
  toggles?: PillToggle[];
  actions?: PillAction[];
  jumps?: never;
}

/** The render shape the island reads: whichever descriptor is active. */
export interface PillDescriptor extends PillAmbient {
  jumps?: PillJump[];
  toggles?: PillToggle[];
  actions?: PillAction[];
}

interface PillZone {
  id: string;

  depth: number;
  descriptor: PillZoneDescriptor;
  /** Called when this zone stops being the selected one (another took over, it was let go): it clears its own outline. */
  release?: () => void;
  /** Called when the island takes this zone up from its linger (adoptLinger): it wears the selected outline again. */
  adopt?: () => void;
}

/** How a zone came to be selected: a click (or Enter) or a deliberate hold (touch, pen or a held mouse button). */
export type PinHow = 'click' | 'hold';

export interface PillTransient {
  id: number;
  label: string;
  tone: 'default' | 'success' | 'accent';
}

interface PillContextValue {

  kbActive: boolean;
  /** The same Caps Lock state as kbActive, but written synchronously in the key listener itself — a key
   *  handler can read it during the very dispatch that follows the Caps Lock press, before React has
   *  re-rendered with the state. kbActive stays the render-time truth; this is the event-time truth. */
  kbActiveRef: React.RefObject<boolean>;

  descriptor: PillStageDescriptor | null;
  setDescriptor: (d: PillStageDescriptor | null) => void;

  activeDescriptor: PillDescriptor | null;

  zoneChain: { depth: number; title: string }[];

  zoneActive: boolean;
  /** What 1–9 act on right now: the selected (pinned) thing beats the hovered thing beats the page. */
  contextSource: ContextSource;
  pushZone: (z: PillZone) => void;
  updateZone: (id: string, descriptor: PillZoneDescriptor) => void;
  /** The pointer or focus left the zone. With `linger`, it can still be taken up by the island for a moment (adoptLinger). */
  popZone: (id: string, opts?: { linger?: boolean }) => void;
  /** The zone is gone (unmounted, or it has nothing to offer now): never shown again, and let go if it was selected. */
  dropZone: (id: string) => void;

  pinZone: (z: PillZone, how?: PinHow) => void;
  /** Let go of the selected thing (all of it, or only if it is `id`). */
  clearPin: (id?: string) => void;
  /** The selection came from a deliberate hold: the island keeps its controls up until it is let go. */
  pinHeld: boolean;
  /**
   * The pointer or focus has just reached the island: the thing it left on
   * the way (within LINGER_MS) becomes the selection, so what you hovered is
   * what the island acts on when you get there. True if one was taken up.
   */
  adoptLinger: () => boolean;
  transient: PillTransient | null;

  emit: (label: string, tone?: PillTransient['tone']) => void;
}

const Ctx = createContext<PillContextValue | null>(null);

export function PillProvider({ children }: { children: React.ReactNode }) {
  const [descriptor, setDescriptor] = useState<PillStageDescriptor | null>(null);
  const [zones, setZones] = useState<PillZone[]>([]);
  const [pinnedZone, setPinnedZone] = useState<PillZone | null>(null);
  const [transient, setTransient] = useState<PillTransient | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emit = useCallback((label: string, tone: PillTransient['tone'] = 'default') => {
    setTransient({ id: Date.now(), label, tone });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTransient(null), 2600);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const [kbActive, setKbActive] = useState(false);
  const kbRef = useRef(false);
  useEffect(() => {
    const sync = (e: KeyboardEvent) => {
      if (typeof e.getModifierState !== 'function') return;
      // The ref is written here, inside the event dispatch, so it is already true when the NEXT keydown
      // is handled — a state update would only land with the re-render that follows.
      kbRef.current = e.getModifierState('CapsLock');
      setKbActive(kbRef.current);
    };
    window.addEventListener('keydown', sync);
    window.addEventListener('keyup', sync);
    document.documentElement.dataset.keysBound = '1'; // the sign, for a browser spec, that a key pressed now is heard
    return () => {
      delete document.documentElement.dataset.keysBound;
      window.removeEventListener('keydown', sync);
      window.removeEventListener('keyup', sync);
    };
  }, []);

  // A zone left on the way to the island lingers for a moment (adoptLinger).
  const linger = useRef<{ zone: PillZone; timer: ReturnType<typeof setTimeout> } | null>(null);
  const dropLinger = useCallback((id?: string) => {
    const l = linger.current;
    if (!l || (id && l.zone.id !== id)) return;
    clearTimeout(l.timer);
    linger.current = null;
  }, []);
  useEffect(() => () => dropLinger(), [dropLinger]);

  // The live list and selection, mirrored in refs so updateZone can tell what changed without
  // a side effect (or a mutation) inside a state updater.
  const zonesRef = useRef<PillZone[]>([]);
  useLayoutEffect(() => { zonesRef.current = zones; });
  const pinnedRef = useRef<PillZone | null>(null);
  const pushZone = useCallback((z: PillZone) => {
    dropLinger(); // a new thing under the pointer: the one left behind is no longer on the way anywhere
    const nextZones = [...zonesRef.current.filter(p => p.id !== z.id), z];
    zonesRef.current = nextZones;
    setZones(nextZones);
  }, [dropLinger]);
  // A zone's owner re-renders with a fresh descriptor object every time (its handlers are new
  // closures) and tells the island while the zone is held. If that re-render is caused by this
  // very state, the two feed each other without end. So a descriptor that says the same thing
  // (JSON drops the functions) only refreshes its handlers on the ref-held zone objects, which
  // render nothing, and state changes only when what the island would show has changed. This
  // runs outside any state updater (in an effect or event), reading the refs, never in render.
  const updateZone = useCallback((id: string, d: PillZoneDescriptor) => {
    const nextJson = JSON.stringify(d);
    const refresh = (z: PillZone): PillZone => {
      if (JSON.stringify(z.descriptor) === nextJson) { z.descriptor = d; return z; }
      return { ...z, descriptor: d };
    };
    let changed = false;
    const kept = zonesRef.current.map((z) => {
      if (z.id !== id) return z;
      const n = refresh(z);
      if (n !== z) changed = true;
      return n;
    });
    zonesRef.current = kept;
    if (changed) setZones(kept);
    const pinned = pinnedRef.current;
    if (pinned?.id === id) {
      const n = refresh(pinned);
      if (n !== pinned) { pinnedRef.current = n; setPinnedZone(n); }
    }
  }, []);
  const popZone = useCallback((id: string, opts?: { linger?: boolean }) => {
    const leaving = zonesRef.current.find(p => p.id === id);
    if (opts?.linger && leaving) {
      dropLinger();
      linger.current = { zone: leaving, timer: setTimeout(() => { linger.current = null; }, LINGER_MS) };
    }
    const kept = zonesRef.current.filter(p => p.id !== id);
    zonesRef.current = kept;
    setZones(kept);
  }, [dropLinger]);

  // The selected zone lives in pinnedRef (declared above): letting go tells the zone itself
  // (its outline) without a side effect inside a state updater.
  const [pinHeld, setPinHeld] = useState(false);
  const setPin = useCallback((z: PillZone | null, how: PinHow = 'click') => {
    const prev = pinnedRef.current;
    if (prev && prev.id !== z?.id) prev.release?.();
    pinnedRef.current = z;
    setPinnedZone(z);
    setPinHeld(!!z && how === 'hold');
  }, []);
  const pinZone = useCallback((z: PillZone, how: PinHow = 'click') => { dropLinger(); setPin(z, how); }, [dropLinger, setPin]);
  const clearPin = useCallback((id?: string) => {
    if (id && pinnedRef.current?.id !== id) return;
    if (pinnedRef.current) setPin(null);
  }, [setPin]);
  const dropZone = useCallback((id: string) => {
    dropLinger(id);
    const kept = zonesRef.current.filter(p => p.id !== id);
    zonesRef.current = kept;
    setZones(kept);
    clearPin(id);
  }, [dropLinger, clearPin]);
  const adoptLinger = useCallback(() => {
    const l = linger.current;
    if (!l) return false;
    clearTimeout(l.timer);
    linger.current = null;
    setPin(l.zone, 'click');
    l.zone.adopt?.();
    return true;
  }, [setPin]);

  // Letting go of the selection, the same for every input: Escape (outside
  // a text field, with no dialog or menu open — Escape is theirs then), or
  // a click or tap somewhere that is not the selected thing, the island, or
  // a dialog/menu the thing's own control opened. A click on another zone
  // lets go here and that zone's own click selects it a moment later. A
  // scroll is not a click, so scrolling a phone never drops the selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !pinnedRef.current || isEditable(e.target) || overlayDepth() > 0) return;
      clearPin();
    };
    const onClick = (e: MouseEvent) => {
      if (!pinnedRef.current) return;
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.closest('[data-mc-zone="selected"], [data-taskbar], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [aria-modal="true"], [data-mc-keep-pin], [data-mc-haptic]')) return;
      if (overlayDepth() > 0) return;
      clearPin();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick, true);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick, true); };
  }, [clearPin]);

  const topZone = zones.length
    ? zones.reduce((best, z) => (z.depth >= best.depth ? z : best), zones[0])
    : null;
  // Selection > hover > page (owner, 2026-12-12): a clicked/pinned thing
  // keeps the digit row until it is cleared, even while the pointer moves
  // over other zones — the deck names the winner, so the keys never act
  // on something invisible.
  const contextSource = resolveContextSource({ selected: !!pinnedZone, hovered: !!topZone });
  const activeDescriptor = pinnedZone?.descriptor ?? topZone?.descriptor ?? descriptor;

  const zoneChain: { depth: number; title: string }[] = [];
  if (descriptor?.title) zoneChain.push({ depth: 0, title: descriptor.title });
  const chainZones = pinnedZone ? [pinnedZone] : zones;
  [...chainZones]
    .sort((a, b) => a.depth - b.depth)
    .forEach(z => {
      const title = z.descriptor.title || z.descriptor.module;
      if (title) zoneChain.push({ depth: z.depth, title });
    });

  return (
    <Ctx.Provider value={{
      kbActive, kbActiveRef: kbRef,
      descriptor, setDescriptor,
      activeDescriptor, zoneChain, zoneActive: zones.length > 0 || !!pinnedZone, contextSource,
      pushZone, updateZone, popZone, dropZone, pinZone, clearPin, pinHeld, adoptLinger,
      transient, emit,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePill(): PillContextValue {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePill must be used within a PillProvider');
  return c;
}

/**
 * Whether Caps Lock is on for this key event: the tracked state (kbActiveRef, written synchronously
 * by the provider's listener) or the event's own word for it. A key handler that gates on this never
 * waits on a re-render or an effect having run since the state changed.
 */
export function capsLockOn(tracked: boolean, e: KeyboardEvent): boolean {
  return tracked || (typeof e.getModifierState === 'function' && e.getModifierState('CapsLock'));
}

/**
 * Puts this page's descriptor on the island while the page is mounted. It is
 * republished when anything it shows changes (the JSON of its data — titles,
 * fields, toggle states, action labels); its callbacks are the ones from that
 * render.
 */
export function usePillStage(descriptor: PillStageDescriptor | null) {
  const { setDescriptor } = usePill();
  const shown = JSON.stringify(descriptor);
  const latest = useEffectEvent(() => descriptor);
  // The descriptor is republished only when its visible shape changes, so the handlers it carries are stable wrappers that
  // call the current render's handler: an action closed over state that is not in a label or field never runs stale.
  const live = useRef(descriptor);
  useLayoutEffect(() => { live.current = descriptor; });
  useEffect(() => { setDescriptor(withLiveHandlers(latest(), () => live.current)); }, [shown, setDescriptor]);
  useEffect(() => () => setDescriptor(null), [setDescriptor]);
}

/** The descriptor with each action's and toggle's handler replaced by one that calls the newest descriptor's handler of the same id. */
export function withLiveHandlers<T extends PillDescriptor>(d: T | null, current: () => T | null): T | null {
  if (!d) return d;
  return {
    ...d,
    ...(d.jumps ? { jumps: d.jumps.map((j) => ({ ...j, onClick: () => (current()?.jumps?.find((x) => x.id === j.id) ?? j).onClick() })) } : {}),
    ...(d.toggles ? { toggles: d.toggles.map((t) => ({ ...t, onToggle: () => (current()?.toggles?.find((x) => x.id === t.id) ?? t).onToggle() })) } : {}),
    ...(d.actions ? { actions: d.actions.map((a) => ({ ...a, onClick: () => (current()?.actions?.find((x) => x.id === a.id) ?? a).onClick() })) } : {}),
  } as T;
}

let zoneSeq = 0;

/**
 * The zone press, one model for every pointer (owner, 2026-12-13 "make sure
 * it's perfect"; 2026-12-19 "the 3D touch thing", touch, mouse and keyboard
 * the same way). Holding still on a thing selects it without using it: the
 * thing rings while the hold builds, then wears the selected outline, the
 * device gives a tick where it can, and the island keeps that thing's
 * controls up until you let go (Escape, a tap or click elsewhere, the ×
 * on the island). A plain tap or click still does what it always did, and
 * selects the thing as it does. Touch and pen hold for ZONE_LONG_PRESS_MS;
 * a mouse holds longer (ZONE_MOUSE_HOLD_MS) so a slow click is never taken
 * for a hold, and its ring waits ZONE_MOUSE_RING_MS so ordinary clicks do
 * not flash. Constants are exported so tests and specs hold the same numbers.
 */
export const ZONE_LONG_PRESS_MS = 480;
export const ZONE_MOUSE_HOLD_MS = 700;
export const ZONE_MOUSE_RING_MS = 200;
export const ZONE_PRESS_MOVE_CANCEL_PX = 10;
/** How long a thing the pointer (or focus) left can still be taken up by the island on arrival. */
export const LINGER_MS = 900;
/** How long the one-shot click suppressor waits for the synthetic click after a fired hold. */
const ZONE_SUPPRESS_CLICK_MS = 700;

// A pointerdown an inner zone already claimed must not arm an outer zone
// too (nested zones: the deepest thing wins, as with hover depth). The
// event itself is marked, never stopped — ancestors keep their handlers.
const claimedPresses = new WeakSet<object>();

// One zone hold at a time, suite-wide: a second finger landing on any
// zone cancels the hold in progress instead of arming a rival one.
let activeZonePress: { pointerId: number; owner: object; cancel: () => void } | null = null;

interface ZonePress {
  pointerId: number;
  x: number;
  y: number;
  el: HTMLElement;
  timer: ReturnType<typeof setTimeout> | null;
  /** The mouse ring's own delay. */
  ringTimer: ReturnType<typeof setTimeout> | null;
  fired: boolean;
  /** Cancelled after firing (second finger, sliding off): the pin stands
   *  and the record stays until release, so the click is still swallowed. */
  cancelled: boolean;
}

export function usePillZone(descriptor: PillZoneDescriptor | null, depth = 1) {
  // A zone outside the island's provider (a split pane, a public page, a
  // unit test rendering one card) registers nothing and breaks nothing:
  // the thing keeps its own handlers, the digits simply have no owner.
  const pill = useContext(Ctx);
  const noop = useCallback(() => {}, []);
  const pushZone = pill?.pushZone ?? noop;
  const updateZone = pill?.updateZone ?? noop;
  const popZone = pill?.popZone ?? noop;
  const dropZone = pill?.dropZone ?? noop;
  const pinZone = pill?.pinZone ?? noop;
  const idRef = useRef<string>(`zone-${++zoneSeq}`);
  const hovered = useRef(false);
  const pinned = useRef(false);
  /** The element wearing this zone's outline while it is selected. */
  const pinnedEl = useRef<HTMLElement | null>(null);
  const latest = useRef(descriptor);
  useLayoutEffect(() => { latest.current = descriptor; });

  // Let go (the provider calls this when another thing is selected or the
  // selection is cleared): the outline goes back to hover, or off — before
  // this, every thing ever selected kept its outline until the page changed.
  const release = useCallback(() => {
    pinned.current = false;
    const el = pinnedEl.current;
    pinnedEl.current = null;
    if (el?.dataset.mcZone === 'selected') {
      if (hovered.current) el.dataset.mcZone = 'hover';
      else delete el.dataset.mcZone;
    }
  }, []);

  /** The element last hovered or focused, for the island taking the thing up after the pointer left it. */
  const lastEl = useRef<HTMLElement | null>(null);
  const adopt = useCallback(() => {
    pinned.current = true;
    const el = lastEl.current;
    if (el && el.isConnected) { el.dataset.mcZone = 'selected'; pinnedEl.current = el; }
  }, []);

  const pin = useCallback((el: HTMLElement | null, how: PinHow) => {
    if (!latest.current) return;
    if (pinnedEl.current && pinnedEl.current !== el && pinnedEl.current.dataset.mcZone === 'selected') delete pinnedEl.current.dataset.mcZone;
    if (el) { el.dataset.mcZone = 'selected'; pinnedEl.current = el; }
    pinned.current = true;
    pinZone({ id: idRef.current, depth, descriptor: latest.current, release, adopt }, how);
  }, [pinZone, depth, release, adopt]);

  useEffect(() => {
    if ((hovered.current || pinned.current) && descriptor) updateZone(idRef.current, descriptor);
    // A thing that has nothing to offer any more is no longer what the keys act on.
    if (!descriptor && (hovered.current || pinned.current)) { hovered.current = false; release(); dropZone(idRef.current); }
  }, [descriptor, updateZone, dropZone, release]);

  useEffect(() => {
    const id = idRef.current;
    // Gone from the page: never shown again, and let go if it was selected
    // (the island once kept a deleted card's controls until the page changed).
    return () => { dropZone(id); };
  }, [dropZone]);

  // The thing itself says it owns the keys while hovered/selected
  // (data-mc-zone, styled in globals.css) — the user always knows what
  // 1–9 will act on before pressing.
  const onMouseEnter = useCallback((e?: React.MouseEvent) => {
    if (!latest.current) return;
    hovered.current = true;
    if (e?.currentTarget instanceof HTMLElement) {
      lastEl.current = e.currentTarget;
      if (e.currentTarget.dataset.mcZone !== 'selected') e.currentTarget.dataset.mcZone = 'hover';
    }
    pushZone({ id: idRef.current, depth, descriptor: latest.current, release, adopt });
  }, [pushZone, depth, release, adopt]);

  // Leaving lingers for a moment: a pointer on its way to the island takes
  // the thing with it (adoptLinger), so hovering a card and then using the
  // island's controls acts on the card, not on the page.
  const onMouseLeave = useCallback((e?: React.MouseEvent) => {
    hovered.current = false;
    if (e?.currentTarget instanceof HTMLElement && e.currentTarget.dataset.mcZone === 'hover') delete e.currentTarget.dataset.mcZone;
    popZone(idRef.current, { linger: true });
  }, [popZone]);

  const onClick = useCallback((e?: React.MouseEvent) => {
    pin(e?.currentTarget instanceof HTMLElement ? e.currentTarget : null, 'click');
  }, [pin]);

  // Keyboard focus is hover for people who tab: the focused thing owns the
  // digit row the same way, and lets go on blur (unless pinned by a click).
  const onFocus = useCallback((e?: React.FocusEvent) => {
    if (!latest.current) return;
    hovered.current = true;
    if (e?.currentTarget instanceof HTMLElement) {
      lastEl.current = e.currentTarget;
      if (e.currentTarget.dataset.mcZone !== 'selected') e.currentTarget.dataset.mcZone = 'hover';
    }
    pushZone({ id: idRef.current, depth, descriptor: latest.current, release, adopt });
  }, [pushZone, depth, release, adopt]);

  const onBlur = useCallback((e?: React.FocusEvent) => {
    hovered.current = false;
    if (e?.currentTarget instanceof HTMLElement && e.currentTarget.dataset.mcZone === 'hover') delete e.currentTarget.dataset.mcZone;
    popZone(idRef.current, { linger: true });
  }, [popZone]);

  // ── The hold: select without using ─────────────────────────────────────
  // Tap/click is untouched (the child's own click, and the click-pin above).
  // Hold still and the zone pins with how = 'hold', so the island keeps its
  // controls up; the thing rings while the hold builds ([data-mc-pressing],
  // globals.css) and the device ticks at the threshold (lib/os/haptic).
  // Sliding past the move threshold, a second finger, pointercancel (a
  // scroll or a native drag starting) or leaving the thing cancels; releasing
  // after a fired hold swallows the one synthetic click so the tap never also
  // fires. A press that starts on a text field (input/textarea/select/
  // contenteditable) is the field's, never the zone's. A mouse holds only
  // with the main button and no modifier (Shift/Ctrl/⌘-click are selection
  // and new-tab gestures), longer than a finger, and never holds off text
  // selection: a drag to select cancels the hold by moving.
  const press = useRef<ZonePress | null>(null);
  const pressOwner = useRef<object>({});
  const suppressor = useRef<{ el: HTMLElement; handler: (e: Event) => void; timer: ReturnType<typeof setTimeout> } | null>(null);

  const endPress = useCallback(() => {
    if (activeZonePress?.owner === pressOwner.current) activeZonePress = null;
    const p = press.current;
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    if (p.ringTimer) clearTimeout(p.ringTimer);
    delete p.el.dataset.mcPressing;
    press.current = null;
  }, []);

  const clearSuppressor = useCallback(() => {
    const s = suppressor.current;
    if (!s) return;
    clearTimeout(s.timer);
    s.el.removeEventListener('click', s.handler, true);
    suppressor.current = null;
  }, []);

  // A cancel before the threshold ends the press outright. A cancel
  // after it fired (second finger, pen sliding off) keeps the record
  // until the original release so that release's click is still
  // swallowed — with a leak guard in case the release lands where no
  // handler hears it, and the next press force-ends a stale record.
  const cancelPress = useCallback(() => {
    const p = press.current;
    if (!p) { endPress(); return; }
    if (p.fired && !p.cancelled) {
      p.cancelled = true;
      delete p.el.dataset.mcPressing;
      p.timer = setTimeout(endPress, 2000);
      return;
    }
    endPress();
  }, [endPress]);

  // Timers and the suppressor never outlive the zone.
  useEffect(() => () => { endPress(); clearSuppressor(); }, [endPress, clearSuppressor]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!pill || !latest.current || e.defaultPrevented) return; // no island, no pin to offer — never swallow a tap for nothing
    const mouse = e.pointerType === 'mouse';
    if (!mouse && e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (mouse && (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) return;
    if (activeZonePress && activeZonePress.pointerId !== e.pointerId) {
      activeZonePress.cancel(); // a second finger cancels the hold, wherever it lands
      claimedPresses.add(e.nativeEvent);
      return;
    }
    if (claimedPresses.has(e.nativeEvent)) return;
    claimedPresses.add(e.nativeEvent);
    if (!(e.currentTarget instanceof HTMLElement)) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    if (press.current) endPress(); // a stale record from a release no handler heard
    const el = e.currentTarget;
    const p: ZonePress = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, el, timer: null, ringTimer: null, fired: false, cancelled: false };
    // A finger hears its hold from touch-down; a mouse only once it is plainly a hold.
    if (mouse) p.ringTimer = setTimeout(() => { if (press.current === p) el.dataset.mcPressing = 'mouse'; }, ZONE_MOUSE_RING_MS);
    else el.dataset.mcPressing = 'true';
    p.timer = setTimeout(() => {
      if (press.current !== p || !latest.current) return;
      p.fired = true;
      p.timer = null;
      pin(el, 'hold');
      pressHaptic();
    }, mouse ? ZONE_MOUSE_HOLD_MS : ZONE_LONG_PRESS_MS);
    press.current = p;
    activeZonePress = { pointerId: e.pointerId, owner: pressOwner.current, cancel: cancelPress };
  }, [pill, pin, cancelPress, endPress]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.pointerId !== e.pointerId || p.fired || p.cancelled) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > ZONE_PRESS_MOVE_CANCEL_PX) endPress();
  }, [endPress]);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.pointerId !== e.pointerId) return;
    const { fired, el } = p;
    endPress();
    if (!fired) return; // a tap: the click that follows is the child's, untouched
    // The release after a hold must not also tap. One capture-phase
    // listener on the thing itself eats exactly the synthetic click
    // (before React's root handler ever sees it, so the child's own
    // onClick and any ancestor's stay silent), then removes itself —
    // or expires, if no click ever comes, so a later real tap is safe.
    clearSuppressor();
    const handler = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); clearSuppressor(); };
    suppressor.current = { el, handler, timer: setTimeout(clearSuppressor, ZONE_SUPPRESS_CLICK_MS) };
    el.addEventListener('click', handler, true);
  }, [endPress, clearSuppressor]);

  const onPointerCancel = useCallback((e: React.PointerEvent) => {
    if (press.current?.pointerId === e.pointerId) endPress();
  }, [endPress]);

  const onPointerLeave = useCallback((e: React.PointerEvent) => {
    if (press.current?.pointerId === e.pointerId) cancelPress();
  }, [cancelPress]);

  // The browser's own long-press menu (and iOS's link preview) must not
  // open over a zone hold; outside a press, a context menu is the child's
  // business as before.
  const onContextMenu = useCallback((e: React.MouseEvent) => {
    if (press.current) e.preventDefault();
  }, []);

  return {
    onMouseEnter, onMouseLeave, onClick, onFocus, onBlur,
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onPointerLeave, onContextMenu,
  };
}

export function usePillEmit() {
  return usePill().emit;
}
