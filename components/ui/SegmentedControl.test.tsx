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
});

afterEach(cleanup);
