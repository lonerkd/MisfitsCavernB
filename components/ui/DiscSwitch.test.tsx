// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach } from 'vitest';
afterEach(cleanup);
import { DiscSwitch, Lamp, SteppedDisc } from './DiscSwitch';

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

describe('DiscSwitch at row scale (Run B disc sweep)', () => {
  it('compact draws the small lamp and carries its words inside the target', () => {
    const onChange = vi.fn();
    const { container } = render(<DiscSwitch compact hideState on={false} onChange={onChange} label="Compare Ana Reyes" text="Compare" />);
    const s = screen.getByRole('switch', { name: 'Compare Ana Reyes' });
    expect(s.textContent).toContain('Compare');
    expect(container.querySelector('[data-state]')?.getAttribute('style')).toContain('width: 18px');
    fireEvent.click(screen.getByText('Compare'));
    expect(onChange).toHaveBeenCalledWith(true);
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

describe('SteppedDisc (the dial with more than two stops)', () => {
  const options = [
    { value: 'off', label: 'Off' },
    { value: 'draft', label: 'Draft' },
    { value: 'final', label: 'Final' },
  ] as const;
  it('says its stop in words and steps forward on click, wrapping', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SteppedDisc value="draft" options={options} onChange={onChange} label="Cut state" />);
    expect(screen.getByText('Draft')).toBeTruthy();
    const dial = screen.getByRole('slider', { name: 'Cut state' });
    expect(dial.getAttribute('aria-valuetext')).toBe('Draft');
    fireEvent.click(dial);
    expect(onChange).toHaveBeenCalledWith('final');
    rerender(<SteppedDisc value="final" options={options} onChange={onChange} label="Cut state" />);
    fireEvent.click(screen.getByRole('slider', { name: 'Cut state' }));
    expect(onChange).toHaveBeenLastCalledWith('off');
  });
  it('arrow keys step without wrapping', () => {
    const onChange = vi.fn();
    render(<SteppedDisc value="final" options={options} onChange={onChange} label="Cut state" />);
    const dial = screen.getByRole('slider', { name: 'Cut state' });
    fireEvent.keyDown(dial, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(dial, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith('draft');
  });
  it('stepping skips a disabled stop and never lands on it', () => {
    const onChange = vi.fn();
    const gated = [
      { value: 'todo', label: 'To do' },
      { value: 'review', label: 'In review' },
      { value: 'done', label: 'Done', disabled: true },
    ] as const;
    render(<SteppedDisc compact value="review" options={gated} onChange={onChange} label="Status" />);
    const dial = screen.getByRole('slider', { name: 'Status' });
    fireEvent.keyDown(dial, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled(); // done is gated; no reachable stop past review
    fireEvent.click(dial); // click wraps, skipping the gated stop
    expect(onChange).toHaveBeenCalledWith('todo');
  });
});
