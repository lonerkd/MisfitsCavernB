// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { FrameMarks } from './FrameMarks';

afterEach(cleanup);
const arrow = { x1: 100, y1: 100, x2: 800, y2: 450 };
const props = { label: 'Shot 1.1A', onChange: vi.fn(), onFull: vi.fn() };

describe('FrameMarks', () => {
  it('draws nothing on a frame with no arrows when it is not in drawing mode', () => {
    const { container } = render(<FrameMarks {...props} arrows={[]} drawing={false} />);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('shows the arrows it holds and says how many', () => {
    render(<FrameMarks {...props} arrows={[arrow, arrow]} drawing={false} />);
    expect(screen.getByRole('img', { name: 'Shot 1.1A: 2 arrows on the frame' })).toBeTruthy();
    expect(document.querySelectorAll('line')).toHaveLength(2);
  });

  it('invites a drawing in drawing mode, and a click on an arrow removes just that one', () => {
    const onChange = vi.fn();
    render(<FrameMarks {...props} onChange={onChange} arrows={[arrow, { ...arrow, x2: 900 }]} drawing />);
    expect(screen.getByRole('img', { name: /Shot 1.1A: 2 arrows/ })).toBeTruthy();
    fireEvent.click(document.querySelectorAll('g')[0]!);
    expect(onChange).toHaveBeenCalledWith([{ ...arrow, x2: 900 }]);
  });

  it('does not let a click remove an arrow when not in drawing mode', () => {
    const onChange = vi.fn();
    render(<FrameMarks {...props} onChange={onChange} arrows={[arrow]} drawing={false} />);
    fireEvent.click(document.querySelector('g')!);
    expect(onChange).not.toHaveBeenCalled();
  });
});
