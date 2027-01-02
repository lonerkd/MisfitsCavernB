// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ErrorBar, SectionHeader, StatusPill, Toggle, cx } from './ui';
import { ReadOnlyNote } from './production/ReadOnlyNote';
import { TabHeader } from './TabHeader';

afterEach(cleanup);

describe('Studio shared parts', () => {
  it('cx joins only what is set', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b');
  });

  it('SectionHeader shows its subtitle and actions only when given', () => {
    const { rerender } = render(<SectionHeader id="h" title="Crew" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Crew' }).id).toBe('h');
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SectionHeader title="Crew" subtitle="Who is on it" actions={<button type="button">Add</button>} />);
    expect(screen.getByText('Who is on it')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
  });

  it('StatusPill is a status that carries its words and title', () => {
    render(<StatusPill tone="error" title="why">Couldn’t read the script</StatusPill>);
    const pill = screen.getByRole('status');
    expect(pill.textContent).toContain('Couldn’t read the script');
    expect(pill.getAttribute('title')).toBe('why');
  });

  it('ErrorBar announces the failure and offers Retry only when it can', () => {
    const retry = vi.fn();
    const { rerender } = render(<ErrorBar message="Could not load scenes" />);
    expect(screen.getByRole('alert').textContent).toContain('Could not load scenes');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    rerender(<ErrorBar message="Could not load scenes" onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('Toggle flips to the opposite of its current state', () => {
    const change = vi.fn();
    render(<Toggle on={false} onChange={change} label="Frosted" />);
    fireEvent.click(screen.getByRole('switch', { name: 'Frosted' }));
    expect(change).toHaveBeenCalledWith(true);
  });

  it('ReadOnlyNote shows the reason, and nothing while the permission is still being asked', () => {
    const { container, rerender } = render(<ReadOnlyNote reason={null} />);
    expect(container.textContent).toBe('');
    rerender(<ReadOnlyNote reason="Only leads can save here" />);
    expect(screen.getByRole('note').textContent).toContain('Only leads can save here');
  });

  it('TabHeader is the section’s h2 with its purpose', () => {
    render(<TabHeader id="t" title="Schedule" tool={{ icon: <svg />, purpose: 'Plan the days' }} />);
    expect(screen.getByRole('heading', { level: 2, name: /Schedule/ })).toBeTruthy();
    expect(screen.getByText('Plan the days')).toBeTruthy();
  });
});
