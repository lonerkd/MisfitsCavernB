// @vitest-environment jsdom
// Caps Lock is the island deck's engage key, and the deck's key handler reads the state through
// kbActiveRef — written synchronously by the provider's own key listener, inside the dispatch itself.
// These tests pin that timing: the ref must already be true while the Caps Lock keydown is still being
// dispatched, so the very next key (the deck key) is gated on the truth, not on whether React has
// re-rendered or an effect has re-run since. That gap was the island-projects-keys flake: the first,
// cold attempt lost the key; the warm retry passed.
import React, { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { PillProvider, usePill, capsLockOn } from './PillContext';

let seen: ReturnType<typeof usePill>;
function Probe() {
  const s = usePill();
  useEffect(() => { seen = s; });
  return <div data-testid="kb">{String(s.kbActive)}</div>;
}

/** A key event whose Caps Lock modifier state is exactly what the test says it is. */
const keyEvent = (type: 'keydown' | 'keyup', key: string, caps: boolean) => {
  const e = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
  Object.defineProperty(e, 'getModifierState', { value: (m: string) => (m === 'CapsLock' ? caps : false) });
  return e;
};

const extraListeners: [string, EventListener][] = [];
const onWindow = (type: string, fn: EventListener) => { window.addEventListener(type, fn); extraListeners.push([type, fn]); };

afterEach(() => {
  cleanup();
  for (const [type, fn] of extraListeners.splice(0)) window.removeEventListener(type, fn);
});

describe('the pill context tracks Caps Lock synchronously', () => {
  it('the ref is already true during the Caps Lock dispatch itself, before any re-render', () => {
    render(<PillProvider><Probe /></PillProvider>);
    let duringDispatch: boolean | null = null;
    // Registered after the provider's own listener, so it runs later in the same dispatch.
    onWindow('keydown', () => { duringDispatch = seen.kbActiveRef.current; });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'CapsLock', true)); });
    expect(duringDispatch).toBe(true);
    expect(seen.kbActiveRef.current).toBe(true);
    expect(screen.getByTestId('kb').textContent).toBe('true');
  });

  it('a deck key pressed immediately after Caps Lock passes the gate — the sequence that used to lose it', () => {
    render(<PillProvider><Probe /></PillProvider>);
    const gate: boolean[] = [];
    // A second listener standing in for the deck's handler: it reads the gate the way onDeckKey does.
    // (While the lock is on, a real keyboard reports the Caps Lock modifier on every key, P included.)
    onWindow('keydown', (e) => { gate.push(capsLockOn(seen.kbActiveRef.current, e as KeyboardEvent)); });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'CapsLock', true)); });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'p', true)); });
    expect(gate).toEqual([true, true]);
  });

  it('keys are not the deck’s while Caps Lock is off, and releasing Caps Lock closes the gate in the same dispatch', () => {
    render(<PillProvider><Probe /></PillProvider>);
    const gate: boolean[] = [];
    onWindow('keydown', (e) => { gate.push(capsLockOn(seen.kbActiveRef.current, e as KeyboardEvent)); });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'p', false)); });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'CapsLock', true)); });
    let refOnKeyup: boolean | null = null;
    onWindow('keyup', () => { refOnKeyup = seen.kbActiveRef.current; });
    act(() => { window.dispatchEvent(keyEvent('keyup', 'CapsLock', false)); });
    act(() => { window.dispatchEvent(keyEvent('keydown', 'p', false)); });
    expect(gate).toEqual([false, true, false]);
    expect(refOnKeyup).toBe(false);
    expect(seen.kbActive).toBe(false);
  });
});

describe('capsLockOn', () => {
  it('the tracked state wins, the event’s own modifier rescues an untracked event, and neither means off', () => {
    expect(capsLockOn(true, keyEvent('keydown', 'p', false))).toBe(true);
    expect(capsLockOn(false, keyEvent('keydown', 'p', true))).toBe(true);
    expect(capsLockOn(false, keyEvent('keydown', 'p', false))).toBe(false);
  });

  it('an event with no getModifierState falls back to the tracked state alone', () => {
    const bare = {} as KeyboardEvent;
    expect(capsLockOn(true, bare)).toBe(true);
    expect(capsLockOn(false, bare)).toBe(false);
  });
});
