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
import { PillProvider, usePill, ZONE_LONG_PRESS_MS } from '@/lib/os/PillContext';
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

  it('mouse never arms the hold — desktop hover/click-pin is unchanged', () => {
    vi.useFakeTimers();
    const { own, row } = room();
    fireEvent.pointerDown(row, { pointerId: 1, pointerType: 'mouse', clientX: 50, clientY: 50 });
    expect(row.dataset.mcPressing).toBeUndefined();
    act(() => { vi.advanceTimersByTime(ZONE_LONG_PRESS_MS * 2); });
    expect(screen.getByTestId('probe').textContent).toBe('page:none:');
    fireEvent.pointerUp(row, { pointerId: 1, pointerType: 'mouse', clientX: 50, clientY: 50 });
    fireEvent.click(row);
    expect(own).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('probe').textContent).toBe('selected:general:open=→ Open channel');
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
    expect(pressing).toContain('user-select: none');
    expect(pressing).toContain('var(--accent)'); // token ring, no literal colour
    expect(pressing).toContain('var(--dur)'); // house duration, no literal timing
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\[data-mc-pressing\] \{ transform: none; transition: none; \}/);
  });
});
