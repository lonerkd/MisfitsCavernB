// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { BottomSheet } from './BottomSheet';

afterEach(cleanup);

const sheet = (open: boolean, onClose: () => void) => (
  <>
    <input aria-label="behind" />
    <BottomSheet open={open} onClose={onClose} title="Tools"><input aria-label="note" /></BottomSheet>
  </>
);

describe('BottomSheet focus', () => {
  it('leaves focus in a field when its owner renders again with a new onClose', () => {
    const { rerender } = render(sheet(false, () => {}));
    screen.getByLabelText('behind').focus();
    rerender(sheet(true, () => {}));
    screen.getByLabelText('note').focus();
    rerender(sheet(true, () => {}));
    expect(document.activeElement).toBe(screen.getByLabelText('note'));
  });

  it('closes on Escape with the newest onClose, and gives focus back when it shuts', () => {
    const first = vi.fn(), second = vi.fn();
    const { rerender } = render(sheet(false, first));
    screen.getByLabelText('behind').focus();
    rerender(sheet(true, first));
    rerender(sheet(true, second));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    rerender(sheet(false, second));
    expect(document.activeElement).toBe(screen.getByLabelText('behind'));
  });
});

describe('BottomSheet room with the keyboard up', () => {
  it('stops reserving for the island the keyboard covers', () => {
    const foot = (keyboard: number) => {
      render(<BottomSheet open onClose={() => {}} title="Tools" keyboard={keyboard}>x</BottomSheet>);
      const value = screen.getByRole('dialog').style.paddingBottom;
      cleanup();
      return value;
    };
    expect(foot(200)).toMatch(/^0(px)?$/);
    expect(foot(0)).not.toMatch(/^0(px)?$/);
  });
});
