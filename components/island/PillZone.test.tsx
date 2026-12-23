// @vitest-environment jsdom
// Zone registrations (Caps remainder, 2026-12-13): hovering, focusing or
// pinning the thing itself publishes its verb-slotted controls; the child
// keeps its own handlers and no wrapper box is added. The phone's hold
// (owner, 2026-12-13) pins the same way without firing the tap.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(() => { cleanup(); vi.useRealTimers(); });
import { LINGER_MS, PillProvider, usePill, ZONE_LONG_PRESS_MS, ZONE_MOUSE_HOLD_MS, ZONE_MOUSE_RING_MS } from '@/lib/os/PillContext';
import { PillZone } from './PillZone';

function Probe() {
  const { activeDescriptor, contextSource } = usePill();
  return <output data-testid="probe">{contextSource}:{activeDescriptor?.title ?? 'none'}:{activeDescriptor?.actions?.map((a) => `${a.slot}=${a.label}`).join(',') ?? ''}</output>;
}

describe('PillZone', () => {
  it('hover publishes the zone, leave withdraws it, click pins it past hover-out', () => {
    const own = vi.fn();
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'jobs', title: 'Gaffer', actions: [{ id: 'apply', slot: 'create', label: 'Apply', onClick: () => {} }] }}>
          <article onClick={own}>Gaffer card</article>
        </PillZone>
      </PillProvider>,
    );
    const card = screen.getByText('Gaffer card');
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.mouseEnter(card);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Gaffer:create=Apply');
    expect(card.dataset.mcZone).toBe('hover');
    fireEvent.mouseLeave(card);
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.click(card);
    expect(own).toHaveBeenCalledTimes(1); // the child's own handler still runs
    fireEvent.mouseLeave(card);
    expect(screen.getByTestId('probe').textContent).toBe('selected:Gaffer:create=Apply');
    expect(card.dataset.mcZone).toBe('selected');
  });

  it('keyboard focus is hover; a null descriptor registers nothing', () => {
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'crew', title: 'Sam', actions: [{ id: 'm', slot: 'people', label: 'Message', onClick: () => {} }] }}>
          <a href="#sam">Sam</a>
        </PillZone>
        <PillZone descriptor={null}><span>Plain</span></PillZone>
      </PillProvider>,
    );
    fireEvent.focus(screen.getByText('Sam'));
    expect(screen.getByTestId('probe').textContent).toBe('hover:Sam:people=Message');
    fireEvent.focusOut(screen.getByText('Sam'));
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.mouseEnter(screen.getByText('Plain'));
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
  });
});

describe('PillZone long-press (the phone pin)', () => {
  const touch = (pointerId = 1, x = 50, y = 50) => ({ pointerId, pointerType: 'touch', clientX: x, clientY: y });

  function room(own = vi.fn()) {
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'lounge', title: 'general', actions: [{ id: 'open', slot: 'open', label: '→ Open channel', onClick: () => {} }] }}>
          <button type="button" onClick={own}>#general</button>
        </PillZone>
      </PillProvider>,
    );
    return { own, row: screen.getByText('#general') };
  }

  it('hold still pins once at the threshold, pulses, and the release does not also tap', () => {
    vi.useFakeTimers();
    const vibrate = vi.fn();
    Object.defineProperty(window.navigator, 'vibrate', { value: vibrate, configurable: true });
    const { own, row } = room();
    fireEvent.pointerDown(row, touch());
    expect(row.dataset.mcPressing).toBe('true'); // the ring/selection hold is on from touch-down
    fireEvent.pointerMove(row, touch(1, 56, 54)); // a few px of finger wobble is still a hold
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS - 1); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
    expect(row.dataset.mcZone).toBe('selected');
    expect(vibrate).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(2000); }); // holding longer never re-fires
    expect(vibrate).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(row, touch());
    expect(row.dataset.mcPressing).toBeUndefined(); // selection/callout restore on release
    fireEvent.click(row); // the synthetic click after the hold is swallowed whole
    expect(own).not.toHaveBeenCalled();
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
    fireEvent.click(row); // a later real tap is the child's again
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('sliding past 10px cancels into scroll; the click is not suppressed', () => {
    vi.useFakeTimers();
    const { own, row } = room();
    fireEvent.pointerDown(row, touch());
    fireEvent.pointerMove(row, touch(1, 50, 61));
    expect(row.dataset.mcPressing).toBeUndefined();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.pointerUp(row, touch(1, 50, 61));
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('release before the threshold is a tap only — no pulse, the child click runs', () => {
    vi.useFakeTimers();
    const vibrate = vi.fn();
    Object.defineProperty(window.navigator, 'vibrate', { value: vibrate, configurable: true });
    const { own, row } = room();
    fireEvent.pointerDown(row, touch());
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS - 100); });
    fireEvent.pointerUp(row, touch());
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(1);
    expect(vibrate).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(vibrate).not.toHaveBeenCalled(); // no timer left behind
  });

  it('a second finger and pointercancel each cancel the hold', () => {
    vi.useFakeTimers();
    const { row } = room();
    fireEvent.pointerDown(row, touch(1));
    fireEvent.pointerDown(row, touch(2, 90, 90));
    expect(row.dataset.mcPressing).toBeUndefined();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.pointerUp(row, touch(1));
    fireEvent.pointerUp(row, touch(2, 90, 90));
    fireEvent.pointerDown(row, touch(1));
    fireEvent.pointerCancel(row, touch(1));
    expect(row.dataset.mcPressing).toBeUndefined();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
  });

  it('a second finger after the hold fired still leaves the release click swallowed', () => {
    vi.useFakeTimers();
    const { own, row } = room();
    fireEvent.pointerDown(row, touch(1));
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS); });
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
    fireEvent.pointerDown(row, touch(2, 90, 90)); // second finger: pin stands, press record stays
    fireEvent.pointerUp(row, touch(2, 90, 90));
    fireEvent.pointerUp(row, touch(1));
    fireEvent.click(row);
    expect(own).not.toHaveBeenCalled();
  });

  it('a zone with no island above it never swallows a tap for nothing', () => {
    vi.useFakeTimers();
    const own = vi.fn();
    render(
      <PillZone descriptor={{ module: 'lounge', title: 'general', actions: [] }}>
        <button type="button" onClick={own}>#general</button>
      </PillZone>,
    );
    const row = screen.getByText('#general');
    fireEvent.pointerDown(row, touch());
    expect(row.dataset.mcPressing).toBeUndefined();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    fireEvent.pointerUp(row, touch());
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('a press starting on a text field is the field’s, never the zone’s', () => {
    vi.useFakeTimers();
    render(
      <PillProvider>
        <Probe />
        <PillZone descriptor={{ module: 'lounge', title: 'general', actions: [] }}>
          <div>
            <input aria-label="Rename channel" />
            <span contentEditable suppressContentEditableWarning>editable note</span>
          </div>
        </PillZone>
      </PillProvider>,
    );
    fireEvent.pointerDown(screen.getByLabelText('Rename channel'), touch());
    fireEvent.pointerDown(screen.getByText('editable note'), touch(2));
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    expect(document.querySelector('[data-mc-pressing]')).toBeNull();
  });

  it('a mouse holds longer than a finger, rings late, and a plain click is untouched', () => {
    vi.useFakeTimers();
    const { own, row } = room();
    const mouse = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 50, clientY: 50 };
    // A quick click: no ring, no hold, the child's click and the click-pin as before.
    fireEvent.pointerDown(row, mouse);
    act(() => { vi.advanceTimersByTime(120); });
    expect(row.dataset.mcPressing).toBeUndefined();
    fireEvent.pointerUp(row, mouse);
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
    // A slow click past the finger's threshold is still a click.
    act(() => { fireEvent.keyDown(window, { key: 'Escape' }); });
    fireEvent.pointerDown(row, mouse);
    act(() => { vi.advanceTimersByTime(ZONE_MOUSE_RING_MS); });
    expect(row.dataset.mcPressing).toBe('mouse'); // the ring, without holding off text selection
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS - ZONE_MOUSE_RING_MS + 50); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.pointerUp(row, mouse);
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(2);
    // A real hold selects without using.
    act(() => { fireEvent.keyDown(window, { key: 'Escape' }); });
    fireEvent.pointerDown(row, mouse);
    act(() => { vi.advanceTimersByTime(ZONE_MOUSE_HOLD_MS); });
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
    fireEvent.pointerUp(row, mouse);
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(2);
  });

  it('a right button or a modifier click never arms a mouse hold', () => {
    vi.useFakeTimers();
    const { row } = room();
    fireEvent.pointerDown(row, { pointerId: 1, pointerType: 'mouse', button: 2, clientX: 50, clientY: 50 });
    act(() => { vi.advanceTimersByTime(ZONE_MOUSE_HOLD_MS * 2); });
    fireEvent.pointerUp(row, { pointerId: 1, pointerType: 'mouse', button: 2 });
    fireEvent.pointerDown(row, { pointerId: 2, pointerType: 'mouse', button: 0, shiftKey: true, clientX: 50, clientY: 50 });
    act(() => { vi.advanceTimersByTime(ZONE_MOUSE_HOLD_MS * 2); });
    expect(row.dataset.mcPressing).toBeUndefined();
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
  });

  it('the browser long-press menu is held off during a press, free otherwise', () => {
    vi.useFakeTimers();
    const { row } = room();
    expect(fireEvent.contextMenu(row)).toBe(true);
    fireEvent.pointerDown(row, touch());
    expect(fireEvent.contextMenu(row)).toBe(false);
    fireEvent.pointerUp(row, touch());
    expect(fireEvent.contextMenu(row)).toBe(true);
  });

  it('unmount clears the timer — a hold never pins from beyond the grave', () => {
    vi.useFakeTimers();
    const { row } = room();
    fireEvent.pointerDown(row, touch());
    cleanup();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.queryByTestId('probe')).toBeNull();
  });

  it('the press state holds off selection/callout and stands still under reduced motion', () => {
    const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8');
    const pressing = css.match(/\[data-mc-pressing\] \{[^}]*\}/)?.[0] ?? '';
    expect(pressing).toContain('-webkit-touch-callout: none');
    // Text selection is held off for a finger only: a mouse must still drag to select.
    expect(pressing).not.toContain('user-select');
    expect(css).toMatch(/\[data-mc-pressing='true'\] \{[^}]*user-select: none/);
    expect(pressing).toContain('var(--accent)'); // token ring, no literal colour
    expect(pressing).toContain('var(--dur)'); // house duration, no literal timing
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\[data-mc-pressing\] \{ transform: none; transition: none; \}/);
  });
});

describe('letting go of the selection (one model for every input)', () => {
  function Held() {
    const { pinHeld, adoptLinger, clearPin } = usePill();
    return (
      <>
        <output data-testid="held">{pinHeld ? 'held' : 'not held'}</output>
        <button type="button" data-testid="adopt" onClick={() => adoptLinger()}>adopt</button>
        <button type="button" data-testid="clear" onClick={() => clearPin()}>clear</button>
      </>
    );
  }
  function two(showB = true) {
    return (
      <PillProvider>
        <Probe />
        <Held />
        <PillZone descriptor={{ module: 'jobs', title: 'A', actions: [{ id: 'a', slot: 'open', label: 'Open A', onClick: () => {} }] }}>
          <article>card A</article>
        </PillZone>
        {showB && (
          <PillZone descriptor={{ module: 'jobs', title: 'B', actions: [{ id: 'b', slot: 'open', label: 'Open B', onClick: () => {} }] }}>
            <article>card B</article>
          </PillZone>
        )}
        <p>empty page</p>
        <div data-taskbar><button type="button">island button</button></div>
      </PillProvider>
    );
  }
  const probe = () => screen.getByTestId('probe').textContent;

  it('selecting another thing takes the outline off the first (no stale highlights)', () => {
    render(two());
    const a = screen.getByText('card A');
    const b = screen.getByText('card B');
    fireEvent.click(a);
    expect(a.dataset.mcZone).toBe('selected');
    fireEvent.click(b);
    expect(b.dataset.mcZone).toBe('selected');
    expect(a.dataset.mcZone).toBeUndefined();
    expect(probe()).toBe('selected:B:open=Open B');
  });

  it('Escape lets go; Escape in a text field or with a dialog open does not', () => {
    render(<>{two()}<input aria-label="note" /></>);
    const a = screen.getByText('card A');
    fireEvent.click(a);
    fireEvent.keyDown(screen.getByLabelText('note'), { key: 'Escape' });
    expect(probe()).toBe('selected:A:open=Open A');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(probe()).toBe('page:none:');
    expect(a.dataset.mcZone).toBeUndefined();
  });

  it('a click on empty page lets go; a click on the island or the thing itself keeps it', () => {
    render(two());
    const a = screen.getByText('card A');
    fireEvent.click(a);
    fireEvent.click(screen.getByText('island button'));
    expect(probe()).toBe('selected:A:open=Open A');
    fireEvent.click(a);
    expect(probe()).toBe('selected:A:open=Open A');
    fireEvent.click(screen.getByText('empty page'));
    expect(probe()).toBe('page:none:');
    expect(a.dataset.mcZone).toBeUndefined();
  });

  it('a selected thing that leaves the page takes its controls with it', () => {
    const { rerender } = render(two());
    fireEvent.click(screen.getByText('card B'));
    expect(probe()).toBe('selected:B:open=Open B');
    rerender(two(false));
    expect(probe()).toBe('page:none:');
  });

  it('a hold keeps the island up (pinHeld); a click does not', () => {
    vi.useFakeTimers();
    render(two());
    const a = screen.getByText('card A');
    fireEvent.click(a);
    expect(screen.getByTestId('held').textContent).toBe('not held');
    fireEvent.pointerDown(a, { pointerId: 1, pointerType: 'touch', clientX: 5, clientY: 5 });
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS); });
    fireEvent.pointerUp(a, { pointerId: 1, pointerType: 'touch', clientX: 5, clientY: 5 });
    expect(screen.getByTestId('held').textContent).toBe('held');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('held').textContent).toBe('not held');
  });

  it('a hovered thing left on the way to the island is what the island takes up', () => {
    vi.useFakeTimers();
    render(two());
    const a = screen.getByText('card A');
    fireEvent.mouseEnter(a);
    fireEvent.mouseLeave(a);
    expect(probe()).toBe('page:none:');
    fireEvent.click(screen.getByTestId('adopt')); // the island's pointer-enter
    expect(probe()).toBe('selected:A:open=Open A');
    expect(a.dataset.mcZone).toBe('selected');
    fireEvent.click(screen.getByTestId('clear'));
    // Too late: the thing was left long ago, the island keeps the page's.
    fireEvent.mouseEnter(a);
    fireEvent.mouseLeave(a);
    act(() => { vi.advanceTimersByTime(LINGER_MS + 1); });
    fireEvent.click(screen.getByTestId('adopt'));
    expect(probe()).toBe('page:none:');
  });

  it('on an iPhone (no vibrate) the hold ticks through a hidden switch and keeps the selection', () => {
    vi.useFakeTimers();
    Object.defineProperty(window.navigator, 'vibrate', { value: undefined, configurable: true });
    const ua = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)');
    render(two());
    const a = screen.getByText('card A');
    fireEvent.pointerDown(a, { pointerId: 1, pointerType: 'touch', clientX: 5, clientY: 5 });
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS); });
    const sw = document.querySelector('[data-mc-haptic] input') as HTMLInputElement | null;
    expect(sw?.getAttribute('switch')).toBe('');
    expect(sw?.checked).toBe(true); // flipped once: the tick
    expect(probe()).toBe('selected:A:open=Open A');
    ua.mockRestore();
  });
});
