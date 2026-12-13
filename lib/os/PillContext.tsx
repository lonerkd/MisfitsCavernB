'use client';

import type { PillSlot } from '@/lib/island/slots';
import { resolveContextSource, type ContextSource } from '@/lib/island/keymap';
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
}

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
  popZone: (id: string) => void;

  pinZone: (z: PillZone) => void;
  clearPin: () => void;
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

  const pushZone = useCallback((z: PillZone) => {
    setZones(prev => [...prev.filter(p => p.id !== z.id), z]);
  }, []);
  const updateZone = useCallback((id: string, d: PillZoneDescriptor) => {
    setZones(prev => prev.map(p => (p.id === id ? { ...p, descriptor: d } : p)));
    setPinnedZone(prev => (prev && prev.id === id ? { ...prev, descriptor: d } : prev));
  }, []);
  const popZone = useCallback((id: string) => {
    setZones(prev => prev.filter(p => p.id !== id));
  }, []);

  const pinZone = useCallback((z: PillZone) => { setPinnedZone(z); }, []);
  const clearPin = useCallback(() => { setPinnedZone(null); }, []);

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
      pushZone, updateZone, popZone, pinZone, clearPin,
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

export function usePillZone(descriptor: PillZoneDescriptor | null, depth = 1) {
  // A zone outside the island's provider (a split pane, a public page, a
  // unit test rendering one card) registers nothing and breaks nothing:
  // the thing keeps its own handlers, the digits simply have no owner.
  const pill = useContext(Ctx);
  const noop = useCallback(() => {}, []);
  const pushZone = pill?.pushZone ?? noop;
  const updateZone = pill?.updateZone ?? noop;
  const popZone = pill?.popZone ?? noop;
  const pinZone = pill?.pinZone ?? noop;
  const idRef = useRef<string>(`zone-${++zoneSeq}`);
  const hovered = useRef(false);
  const pinned = useRef(false);
  const latest = useRef(descriptor);
  useLayoutEffect(() => { latest.current = descriptor; });

  useEffect(() => {
    if ((hovered.current || pinned.current) && descriptor) updateZone(idRef.current, descriptor);
  }, [descriptor, updateZone]);

  useEffect(() => {
    const id = idRef.current;
    return () => { popZone(id); };
  }, [popZone]);

  // The thing itself says it owns the keys while hovered/selected
  // (data-mc-zone, styled in globals.css) — the user always knows what
  // 1–9 will act on before pressing.
  const onMouseEnter = useCallback((e?: React.MouseEvent) => {
    if (!latest.current) return;
    hovered.current = true;
    if (e?.currentTarget instanceof HTMLElement) e.currentTarget.dataset.mcZone = 'hover';
    pushZone({ id: idRef.current, depth, descriptor: latest.current });
  }, [pushZone, depth]);

  const onMouseLeave = useCallback((e?: React.MouseEvent) => {
    hovered.current = false;
    if (e?.currentTarget instanceof HTMLElement && e.currentTarget.dataset.mcZone === 'hover') delete e.currentTarget.dataset.mcZone;
    popZone(idRef.current);
  }, [popZone]);

  const onClick = useCallback((e?: React.MouseEvent) => {
    if (!latest.current) return;
    if (e?.currentTarget instanceof HTMLElement) e.currentTarget.dataset.mcZone = 'selected';
    pinned.current = true;
    pinZone({ id: idRef.current, depth, descriptor: latest.current });
  }, [pinZone, depth]);

  // Keyboard focus is hover for people who tab: the focused thing owns the
  // digit row the same way, and lets go on blur (unless pinned by a click).
  const onFocus = useCallback((e?: React.FocusEvent) => {
    if (!latest.current) return;
    hovered.current = true;
    if (e?.currentTarget instanceof HTMLElement) e.currentTarget.dataset.mcZone = 'hover';
    pushZone({ id: idRef.current, depth, descriptor: latest.current });
  }, [pushZone, depth]);

  const onBlur = useCallback((e?: React.FocusEvent) => {
    hovered.current = false;
    if (e?.currentTarget instanceof HTMLElement && e.currentTarget.dataset.mcZone === 'hover') delete e.currentTarget.dataset.mcZone;
    popZone(idRef.current);
  }, [popZone]);

  return { onMouseEnter, onMouseLeave, onClick, onFocus, onBlur };
}

export function usePillEmit() {
  return usePill().emit;
}
