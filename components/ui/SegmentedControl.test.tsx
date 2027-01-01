// @vitest-environment jsdom
import { afterEach } from 'vitest';
import { describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [{ value: 'open', label: 'Open' }, { value: 'mine', label: 'My Jobs · 2' }] as const;

describe('SegmentedControl', () => {
  it('says which segment is chosen and reports a click on another', () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Jobs view" layoutId="t" options={OPTIONS} value="open" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Jobs view' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-pressed')).toBe('true');
    const mine = screen.getByRole('button', { name: /^My Jobs/ });
    expect(mine.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(mine);
    expect(onChange).toHaveBeenCalledWith('mine');
  });

  it('keeps the chosen segment in view by scrolling only its strip, never the page, and shows no fade while everything fits', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender } = render(<SegmentedControl label="Jobs view" layoutId="t" options={OPTIONS} value="open" onChange={() => {}} />);
    const group = screen.getByRole('group', { name: 'Jobs view' });
    expect(group.hasAttribute('data-more-right')).toBe(false);
    expect(group.hasAttribute('data-more-left')).toBe(false);
    const rect = (left: number, right: number) => ({ left, right, width: right - left, top: 0, bottom: 10, height: 10, x: left, y: 0, toJSON() {} }) as DOMRect;
    Object.defineProperty(group, 'scrollLeft', { value: 0, writable: true, configurable: true });
    group.getBoundingClientRect = () => rect(0, 100);
    const mine = screen.getByRole('button', { name: /^My Jobs/ });
    mine.getBoundingClientRect = () => rect(120, 180);
    scrollIntoView.mockClear();
    rerender(<SegmentedControl label="Jobs view" layoutId="t" options={OPTIONS} value="mine" onChange={() => {}} />);
    expect(group.scrollLeft).toBe(80);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

afterEach(cleanup);
