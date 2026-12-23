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
    // Arc-true travel (Dec 12 2026): the lamp is drawn at twelve and its
    // group rotates about the centre — -135deg (seven o'clock) off, 0 on —
    // instead of cx/cy cutting the chord through the disc.
    const groupOff = lamp.querySelector('g') as SVGGElement;
    expect(groupOff.style.transform).toBe('rotate(-135deg)');
    const dotOff = lamp.querySelectorAll('circle')[1];
    const rOff = Number(dotOff.getAttribute('r'));
    expect(Number(dotOff.getAttribute('cx'))).toBe(9);
    expect(Number(dotOff.getAttribute('cy'))).toBeLessThan(9);
    const arcOff = lamp.querySelectorAll('path')[1];
    expect(arcOff.getAttribute('stroke-dashoffset')).toBe('100');
    rerender(<Lamp on small />);
    expect(lamp.dataset.state).toBe('on');
    expect((lamp.querySelector('g') as SVGGElement).style.transform).toBe('rotate(0deg)');
    expect(lamp.querySelectorAll('path')[1].getAttribute('stroke-dashoffset')).toBe('0');
    const dotOn = lamp.querySelectorAll('circle')[1];
    expect(Number(dotOn.getAttribute('r'))).toBeGreaterThan(rOff);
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
  it('the lamp climbs the same left arc as the switch, resting at each detent', () => {
    const { container, rerender } = render(<SteppedDisc value="off" options={options} onChange={() => {}} label="Cut state" />);
    const group = () => container.querySelector('g') as SVGGElement;
    expect(group().style.transform).toBe('rotate(-135deg)'); // seven o'clock, as Lamp off
    rerender(<SteppedDisc value="draft" options={options} onChange={() => {}} label="Cut state" />);
    expect(group().style.transform).toBe('rotate(-67.5deg)'); // the middle detent, on the left
    // The middle tick sits left of centre — not through the bottom/right.
    const ticks = container.querySelectorAll('line');
    expect(Number(ticks[1].getAttribute('x2'))).toBeLessThan(14);
    rerender(<SteppedDisc value="final" options={options} onChange={() => {}} label="Cut state" />);
    expect(group().style.transform).toBe('rotate(0deg)'); // twelve, as Lamp on
    expect(container.querySelectorAll('path')[1].getAttribute('stroke-dashoffset')).toBe('0');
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

describe('the disc layer (focused disc takes the digit row)', () => {
  it('a switch takes ←/→ and 1/2 for off/on', () => {
    const onChange = vi.fn();
    render(<DiscSwitch on={false} onChange={onChange} label="x" />);
    const s = screen.getByRole('switch', { name: 'x' });
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(true);
    fireEvent.keyDown(s, { key: '1' });
    expect(onChange).toHaveBeenCalledTimes(1); // already off: 1 is a no-op
  });
  it('a stepped disc picks a stop by number and refuses a disabled stop', () => {
    const onChange = vi.fn();
    render(<SteppedDisc value="a" label="dial" onChange={onChange} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }, { value: 'c', label: 'C' }]} />);
    const d = screen.getByRole('slider', { name: 'dial' });
    fireEvent.keyDown(d, { key: '3' });
    expect(onChange).toHaveBeenCalledWith('c');
    fireEvent.keyDown(d, { key: '2' });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(d, { key: 'End' });
    expect(onChange).toHaveBeenCalledWith('c');
  });
});
