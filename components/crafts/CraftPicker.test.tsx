// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const list = [
  { name: 'Gaffer', department: 'Lighting', color: 'var(--accent)' },
  { name: 'Sound Mixer', department: 'Sound', color: 'var(--accent)' },
  { name: 'Boom Operator', department: 'Sound', color: 'var(--accent)' },
];
let loaded = list as typeof list;
let busy = false;
vi.mock('@/lib/crafts/crafts', async (orig) => {
  const real = await orig<typeof import('@/lib/crafts/crafts')>();
  return { ...real, useCrafts: () => ({ crafts: loaded, byName: new Map(loaded.map((c) => [c.name, c])), loading: busy }) };
});
import { CraftPicker } from './CraftPicker';

afterEach(() => { cleanup(); loaded = list; busy = false; });

describe('CraftPicker', () => {
  it('names its button with the chosen craft, or the placeholder', () => {
    const { rerender } = render(<CraftPicker value={null} onChange={() => {}} label="Craft" />);
    expect(screen.getByRole('button', { name: 'Craft: Choose a craft' })).toBeTruthy();
    rerender(<CraftPicker value="Gaffer" onChange={() => {}} label="Craft" />);
    expect(screen.getByRole('button', { name: 'Craft: Gaffer' })).toBeTruthy();
  });

  it('opens a list grouped by department and picks a craft', () => {
    const change = vi.fn();
    render(<CraftPicker value={null} onChange={change} label="Craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    expect(screen.getByRole('group', { name: 'Sound' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Boom Operator' }));
    expect(change).toHaveBeenCalledWith('Boom Operator');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('searches, says when nothing matches, and Enter takes the first match', () => {
    const change = vi.fn();
    render(<CraftPicker value={null} onChange={change} label="Craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    const box = screen.getByLabelText('Search crafts');
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText(/No craft matches “zzz”/)).toBeTruthy();
    fireEvent.change(box, { target: { value: 'gaff' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith('Gaffer');
  });

  it('offers the empty choice only when given one, and clears with null', () => {
    const change = vi.fn();
    const { rerender } = render(<CraftPicker value="Gaffer" onChange={change} label="Craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    expect(screen.queryByRole('button', { name: 'Any craft' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    rerender(<CraftPicker value="Gaffer" onChange={change} label="Craft" noneLabel="Any craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Any craft' }));
    expect(change).toHaveBeenCalledWith(null);
  });

  it('Escape closes it and gives focus back to the button', () => {
    render(<CraftPicker value={null} onChange={() => {}} label="Craft" />);
    const trigger = screen.getByRole('button', { name: /Craft:/ });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByLabelText('Search crafts'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('says it is loading, then says when the list could not load, instead of "no match"', () => {
    loaded = [];
    busy = true;
    const { unmount } = render(<CraftPicker value={null} onChange={() => {}} label="Craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    expect(screen.getByRole('status').textContent).toBe('Loading crafts…');
    unmount();
    busy = false;
    render(<CraftPicker value={null} onChange={() => {}} label="Craft" />);
    fireEvent.click(screen.getByRole('button', { name: /Craft:/ }));
    expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/);
    expect(screen.queryByText(/No craft matches/)).toBeNull();
  });
});
