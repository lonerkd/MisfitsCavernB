// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const phone = vi.hoisted(() => ({ value: { phone: true, landscape: false, keyboard: 0, typing: false, height: 852, offset: 0 } }));
vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => phone.value }));
import { WideView, edgeMargins } from './WideView';

const view = () => render(<WideView id="board" what="every shoot day"><p>the board</p></WideView>);
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); phone.value = { ...phone.value, phone: true, landscape: false }; });

describe('WideView (BACKLOG 3.41: a "turn your phone" view)', () => {
  it('upright on a phone, says the view reads better sideways', () => {
    view();
    expect(screen.getByRole('note').textContent).toContain('Turn your phone sideways to see every shoot day');
    expect(screen.getByText('the board')).toBeTruthy();
  });
  it('remembers on this device that the note was read', () => {
    view();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('note')).toBeNull();
    cleanup();
    view();
    expect(screen.queryByRole('note')).toBeNull();
  });
  it('says nothing sideways or on a desk', () => {
    phone.value = { ...phone.value, landscape: true };
    const { container } = view();
    expect(screen.queryByRole('note')).toBeNull();
    expect(container.querySelector('[data-wide="sideways"]')).toBeTruthy();
    cleanup();
    phone.value = { ...phone.value, phone: false, landscape: true };
    const desk = view();
    expect(screen.queryByRole('note')).toBeNull();
    expect(desk.container.querySelector('[data-wide]')).toBeNull();
  });
});

describe('edgeMargins', () => {
  const none = { marginLeft: 0, marginRight: 0 };
  it('reaches from the box\'s edges to the screen\'s, keeping the safe areas', () => {
    // An 852 pt screen, the box inside a panel padded 21 pt (padding and border), the page inside a 59 pt rail and a 34 pt inset.
    expect(edgeMargins({ left: 80, right: 797 }, none, 852, { left: 59, right: 34 })).toEqual({ marginLeft: -21, marginRight: -21 });
  });
  it('holds once the margins apply (it reads the box with the margins it has)', () => {
    const applied = { marginLeft: -21, marginRight: -21 };
    expect(edgeMargins({ left: 59, right: 818 }, applied, 852, { left: 59, right: 34 })).toEqual(applied);
  });
  it('never pushes a box outward past an edge it already touches', () => {
    expect(edgeMargins({ left: 0, right: 852 }, none, 852, { left: 10, right: 10 })).toEqual(none);
  });
});
