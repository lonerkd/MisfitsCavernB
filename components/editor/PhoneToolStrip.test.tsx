// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhoneToolStrip, type PhoneToolStripProps } from './PhoneToolStrip';

afterEach(cleanup);
const fns = () => ({ setType: vi.fn(), cycle: vi.fn(), undo: vi.fn(), redo: vi.fn(), prevScene: vi.fn(), nextScene: vi.fn(), find: vi.fn(), notes: vi.fn(), tools: vi.fn(), more: vi.fn(), hideKeyboard: vi.fn() });
const mount = (over: Partial<PhoneToolStripProps> = {}) => { const f = fns(); render(<PhoneToolStrip edge={516} {...f} {...over} />); return f; };
const bar = () => screen.getByTestId('phone-writing-bar');

describe('PhoneToolStrip', () => {
  it('sits on the top edge of the keyboard: the bottom of what is visible, not the layout viewport', () => {
    mount();
    expect(bar().style.top).toBe('516px');
    expect(bar().style.transform).toBe('translateY(-100%)');
  });
  it('every tool a phone keyboard lacks is one tap away, named in words as well as an icon', () => {
    const f = mount();
    const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
    tap(/^Done/); tap('Undo'); tap('Redo'); tap(/^Tab/); tap('Previous scene'); tap('Next scene');
    tap('Find and replace'); tap('Notes'); tap('More');
    expect(f.hideKeyboard).toHaveBeenCalledOnce(); expect(f.undo).toHaveBeenCalledOnce(); expect(f.redo).toHaveBeenCalledOnce();
    expect(f.cycle).toHaveBeenCalledWith(false); expect(f.prevScene).toHaveBeenCalledOnce(); expect(f.nextScene).toHaveBeenCalledOnce();
    expect(f.find).toHaveBeenCalledOnce(); expect(f.notes).toHaveBeenCalledOnce(); expect(f.more).toHaveBeenCalledOnce();
    for (const word of ['Done', 'Undo', 'Redo', 'Tab', 'Find', 'Notes', 'More']) expect(bar().textContent).toContain(word);
  });
  it('landscape trades Notes for Tools and keeps icons only', () => {
    const f = mount({ compact: true });
    fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
    expect(f.tools).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Notes' })).toBeNull();
  });
  it('sets the line to an element, and shows which element the line is', () => {
    const f = mount({ current: 'character' });
    const group = screen.getByRole('group', { name: 'This line is' });
    for (const [label, type] of [['Scene', 'slug'], ['Action', 'action'], ['Character', 'character'], ['Dialogue', 'dialogue'], ['Transition', 'transition']]) {
      const b = screen.getByRole('button', { name: label });
      expect(group.contains(b)).toBe(true);
      expect(b.getAttribute('aria-pressed')).toBe(String(type === 'character'));
      fireEvent.click(b);
      expect(f.setType).toHaveBeenLastCalledWith(type);
    }
  });
  it('fits a 393 pt phone without scrolling sideways: the keys share the row', () => {
    mount();
    const keys = screen.getByRole('button', { name: 'Undo' }).parentElement!;
    for (const b of Array.from(keys.querySelectorAll('button'))) expect(b.style.flex).toBe('1 1 0px');
  });
  it('cancels pointerdown on every button so the keyboard and the caret stay', () => {
    mount();
    for (const b of screen.getAllByRole('button')) {
      const down = new Event('pointerdown', { bubbles: true, cancelable: true });
      b.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
    }
  });
  it('touch targets: 36 pt and up in portrait, one short row in landscape', () => {
    mount();
    for (const b of screen.getAllByRole('button')) expect(Number.parseInt(b.style.minHeight, 10)).toBeGreaterThanOrEqual(36);
    cleanup(); mount({ compact: true });
    for (const b of screen.getAllByRole('button')) expect(Number.parseInt(b.style.minHeight || b.style.height, 10)).toBeLessThanOrEqual(34);
  });
  it('gives the field back after a tool, so the keyboard stays up (not for Done)', () => {
    const ta = document.createElement('textarea'); document.body.appendChild(ta); ta.focus();
    const f = mount();
    const tools = screen.getByRole('toolbar');
    fireEvent.touchStart(tools); ta.blur();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(f.undo).toHaveBeenCalled(); expect(document.activeElement).toBe(ta);
    fireEvent.touchStart(tools); ta.blur();
    fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
    expect(document.activeElement).not.toBe(ta);
    ta.remove();
  });
});
