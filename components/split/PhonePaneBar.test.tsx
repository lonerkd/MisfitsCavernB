// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhonePaneBar, type PhonePane } from './PhonePaneBar';

afterEach(cleanup);

const panes: PhonePane[] = [
  { side: 'a', label: 'Script', projectTitle: 'Lighthouse' },
  { side: 'b', label: 'Scenes', projectTitle: 'Lighthouse' },
];

function mount(over: Partial<Parameters<typeof PhonePaneBar>[0]> = {}) {
  const props = {
    panes,
    active: 'a' as const,
    onSelect: vi.fn(),
    onSwap: vi.fn(),
    onClose: vi.fn(),
    ...over,
  };
  render(<PhonePaneBar {...props} />);
  return props;
}

describe('the phone split switcher', () => {
  it('names both panes as whole-card buttons and marks the one showing', () => {
    mount();
    const first = screen.getByRole('button', { name: 'Show first pane: Script in Lighthouse' });
    const second = screen.getByRole('button', { name: 'Show second pane: Scenes in Lighthouse' });
    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(second.getAttribute('aria-pressed')).toBe('false');
    // The card carries the project too — the whole card is the button.
    expect(second.textContent).toContain('Scenes');
    expect(second.textContent).toContain('Lighthouse');
  });

  it('tapping the other card switches to that pane', () => {
    const props = mount();
    fireEvent.click(screen.getByRole('button', { name: /Show second pane/ }));
    expect(props.onSelect).toHaveBeenCalledWith('b');
  });

  it('swap and close are thumb-bar actions of their own', () => {
    const props = mount({ active: 'b' });
    fireEvent.click(screen.getByRole('button', { name: 'Swap the panes' }));
    expect(props.onSwap).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close split screen' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('linked attention in the hidden pane is announced on its card, never a yank', () => {
    mount({ panes: [panes[0], { ...panes[1], updated: true }] });
    expect(screen.getByRole('button', { name: /Show second pane: Scenes in Lighthouse \(updated\)/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Show first pane/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('a pane with no project still names itself', () => {
    mount({ panes: [{ side: 'a', label: 'Lounge', projectTitle: null }, panes[1]] });
    expect(screen.getByRole('button', { name: 'Show first pane: Lounge' }).textContent).toContain('First pane');
  });
});
