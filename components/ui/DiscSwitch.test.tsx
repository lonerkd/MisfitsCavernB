// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach } from 'vitest';
afterEach(cleanup);
import { DiscSwitch, Lamp } from './DiscSwitch';

describe('DiscSwitch', () => {
  it('is a switch with the given name, and reports its state', () => {
    render(<DiscSwitch on={false} onChange={() => {}} label="Studio module" />);
    const s = screen.getByRole('switch', { name: 'Studio module' });
    expect(s.getAttribute('aria-checked')).toBe('false');
  });
  it('asks for the opposite state when pressed', () => {
    const onChange = vi.fn();
    render(<DiscSwitch on onChange={onChange} label="x" />);
    fireEvent.click(screen.getByRole('switch', { name: 'x' }));
    expect(onChange).toHaveBeenCalledWith(false);
  });
  it('does nothing while disabled', () => {
    const onChange = vi.fn();
    render(<DiscSwitch on={false} onChange={onChange} label="x" disabled />);
    fireEvent.click(screen.getByRole('switch', { name: 'x' }));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('says the state in words beside the disc, unless told not to', () => {
    const { rerender } = render(<DiscSwitch on={false} onChange={() => {}} label="x" />);
    expect(screen.getByText('Off')).toBeTruthy();
    rerender(<DiscSwitch on onChange={() => {}} label="x" />);
    expect(screen.getByText('On')).toBeTruthy();
    rerender(<DiscSwitch on onChange={() => {}} label="x" hideState />);
    expect(screen.queryByText('On')).toBeNull();
  });
});

describe('Lamp (the disc without a button, for chips that carry their own words)', () => {
  it('is hidden from assistive tech and the lamp travels from seven o’clock to twelve', () => {
    const { container, rerender } = render(<Lamp on={false} small />);
    const lamp = container.firstElementChild as HTMLElement;
    expect(lamp.getAttribute('aria-hidden')).toBe('true');
    expect(lamp.style.width).toBe('18px');
    expect(lamp.dataset.state).toBe('off');
    const dotOff = lamp.querySelectorAll('circle')[1];
    const off = { cx: Number(dotOff.getAttribute('cx')), cy: Number(dotOff.getAttribute('cy')), r: Number(dotOff.getAttribute('r')) };
    expect(off.cx).toBeLessThan(9); // resting bottom-left, not centred like an eyeball
    expect(off.cy).toBeGreaterThan(9);
    rerender(<Lamp on small />);
    expect(lamp.dataset.state).toBe('on');
    const dotOn = lamp.querySelectorAll('circle')[1];
    expect(Number(dotOn.getAttribute('cx'))).toBe(9); // twelve o'clock
    expect(Number(dotOn.getAttribute('cy'))).toBeLessThan(9);
    expect(Number(dotOn.getAttribute('r'))).toBeGreaterThan(off.r);
  });
});
