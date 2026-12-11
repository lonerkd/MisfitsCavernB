// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InlineSpinner, PanelLoading, Skeleton } from './Loading';

// The loading roles (owner, Dec 11, 2026): panel wait is a named brand
// wait, skeleton is decorative shape, inline ring is silent beside its action.
describe('loading primitives', () => {
  it('PanelLoading names the wait once, in the surface\u2019s words', () => {
    const { container } = render(<PanelLoading label="Loading locations" minHeight={160} />);
    expect(screen.getByRole('progressbar', { name: 'Loading locations' })).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(screen.getByText('Loading locations\u2026').getAttribute('aria-hidden')).toBe('true');
  });

  it('Skeleton is aria-hidden shape in the one shimmer dialect', () => {
    const { container } = render(<Skeleton height={64} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('skeleton');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.height).toBe('64px');
  });

  it('InlineSpinner is decorative by default, named only on request', () => {
    const { container, rerender } = render(<InlineSpinner />);
    expect(container.querySelector('[role="status"]')).toBeNull();
    rerender(<InlineSpinner label="Loading" />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });
});
