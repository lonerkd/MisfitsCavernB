// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BottomSheet } from './BottomSheet';

afterEach(cleanup);

describe('BottomSheet', () => {
  it('renders nothing when closed, a labelled modal dialog when open', () => {
    const { rerender } = render(<BottomSheet open={false} onClose={() => {}} title="Tools">x</BottomSheet>);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<BottomSheet open onClose={() => {}} title="Tools">body</BottomSheet>);
    const d = screen.getByRole('dialog', { name: 'Tools' });
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('body')).toBeTruthy();
  });
  it('closes on Escape, on its close button and on the backdrop', () => {
    const onClose = vi.fn();
    const { container } = render(<BottomSheet open onClose={onClose} title="T">b</BottomSheet>);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(container.querySelector('[aria-hidden]') as Element);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
  it('sits above the keyboard', () => {
    render(<BottomSheet open onClose={() => {}} title="T" keyboard={300}>b</BottomSheet>);
    expect(screen.getByRole('dialog').style.bottom).toBe('300px');
  });
  it('the close button is a thumb target (44 px)', () => {
    render(<BottomSheet open onClose={() => {}} title="T">b</BottomSheet>);
    const b = screen.getByRole('button', { name: 'Close' });
    // IconButton's `lg` is the 44 px size: the class is on the button, and the scale says what it is.
    expect(b.className.split(' ').some((c) => /(^|_)lg(_|$)/.test(c))).toBe(true);
    expect(readFileSync('components/ui/iconButton.module.css', 'utf8')).toMatch(/\.lg \{ composes: btnIconLg /);
    expect(readFileSync('components/ui/primitives.module.css', 'utf8')).toContain('.btnIconLg { width: 44px; height: 44px;');
  });
});
