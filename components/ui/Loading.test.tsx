// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { InlineSpinner, LoadingText, PanelLoading, ProgressBar, Skeleton, SkeletonList } from './Loading';

afterEach(cleanup);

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
    // Anti-flash for every block, composed or lone (Dec 12).
    expect(el.className).toContain('skeleton-wait');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.height).toBe('64px');
  });

  it('InlineSpinner is decorative by default, named only on request', () => {
    const { container, rerender } = render(<InlineSpinner />);
    expect(container.querySelector('[role="status"]')).toBeNull();
    rerender(<InlineSpinner label="Loading" />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });

  it('a lone Skeleton that stands for a surface names the wait', () => {
    render(<Skeleton height={220} label="Loading this post" radius="lg" />);
    const el = screen.getByRole('status', { name: 'Loading this post' });
    expect(el.getAttribute('aria-hidden')).toBeNull();
    expect(el.style.borderRadius).toBe('var(--r-lg)');
    // A named lone skeleton waits 150 ms before it shows, like the list.
    expect(el.className).toContain('skeleton-wait');
  });

  it('SkeletonList is one named wait over decorative rows, late to appear', () => {
    const { container } = render(<SkeletonList label="Loading reports" rows={3} height={72} />);
    const wait = screen.getByRole('status', { name: 'Loading reports' });
    expect(wait.className).toContain('skeleton-wait');
    expect(container.querySelectorAll('.skeleton[aria-hidden="true"]')).toHaveLength(3);
  });

  it('LoadingText is the dense floor: words, announced politely', () => {
    render(<LoadingText label="Loading pins" />);
    expect(screen.getByRole('status').textContent).toBe('Loading pins\u2026');
  });

  it('ProgressBar carries real values and clamps the fill', () => {
    const { container, rerender } = render(<ProgressBar value={3} max={4} label="Finishing path progress" />);
    const bar = screen.getByRole('progressbar', { name: 'Finishing path progress' });
    expect(bar.getAttribute('aria-valuenow')).toBe('3');
    expect(bar.getAttribute('aria-valuemax')).toBe('4');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('75%');
    rerender(<ProgressBar meter value={12} max={8} label="Day 1 pages" tone="danger" />);
    const meter = screen.getByRole('meter', { name: 'Day 1 pages' });
    expect(meter.getAttribute('aria-valuenow')).toBe('8');
    expect((meter.firstElementChild as HTMLElement).style.width).toBe('100%');
    rerender(<ProgressBar value={0} max={0} label="Empty" decorative />);
    expect(container.querySelector('[role]')).toBeNull();
    expect((container.firstElementChild as HTMLElement).getAttribute('aria-hidden')).toBe('true');
  });
});
