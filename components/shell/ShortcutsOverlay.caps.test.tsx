// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import ShortcutsOverlay from './ShortcutsOverlay';

vi.mock('next/navigation', () => ({ usePathname: () => '/community' }));
afterEach(cleanup);

describe('the cheat sheet and the Caps layer', () => {
  it('stays open when the island answered the same ? first', () => {
    // The island's listener, standing ahead of the sheet's: it takes the key and asks the sheet to open.
    const island = (e: KeyboardEvent) => { e.preventDefault(); window.dispatchEvent(new Event('mc-open-shortcuts')); };
    window.addEventListener('keydown', island);
    render(<ShortcutsOverlay />);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', cancelable: true })); });
    window.removeEventListener('keydown', island);
    expect(screen.getAllByText(/secondary door/i)[0]).toBeTruthy();
  });

  it('still opens on a plain ?', () => {
    render(<ShortcutsOverlay />);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', cancelable: true })); });
    expect(screen.getAllByText(/secondary door/i)[0]).toBeTruthy();
  });
});
