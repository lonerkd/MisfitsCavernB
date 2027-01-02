// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ProgressBar } from './ProgressBar';
import EmptyState from './EmptyState';
import { Skeleton, SkeletonList, LoadingText, skeletonRadius } from './Skeleton';

afterEach(cleanup);
const fill = (c: HTMLElement) => c.firstElementChild!.firstElementChild as HTMLElement;

describe('ProgressBar', () => {
  it('reports real values to assistive tech and clamps the fill', () => {
    const { container, rerender } = render(<ProgressBar value={3} max={12} label="Scenes scheduled" valueText="3 of 12" />);
    const bar = screen.getByRole('progressbar', { name: 'Scenes scheduled' });
    expect(bar.getAttribute('aria-valuenow')).toBe('3');
    expect(bar.getAttribute('aria-valuemax')).toBe('12');
    expect(bar.getAttribute('aria-valuetext')).toBe('3 of 12');
    expect(fill(container).style.width).toBe('25%');
    rerender(<ProgressBar value={99} max={12} label="Scenes scheduled" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('12');
    expect(fill(container).style.width).toBe('100%');
  });
  it('never shows a fake percentage for an empty capacity, and is a meter when asked', () => {
    const { container } = render(<ProgressBar value={5} max={0} label="Pages" meter />);
    expect(screen.getByRole('meter', { name: 'Pages' })).toBeTruthy();
    expect(fill(container).style.width).toBe('0%');
  });
  it('hides a decorative bar from assistive tech', () => {
    render(<ProgressBar value={1} max={2} label="x" decorative />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

describe('EmptyState', () => {
  it('shows the title, the subtitle and the action, with the icon hidden from readers', () => {
    render(<EmptyState icon={<svg data-testid="ic" />} title="No campaigns yet" subtitle="Plan festivals." action={<button type="button">Add one</button>} />);
    expect(screen.getByText('No campaigns yet')).toBeTruthy();
    expect(screen.getByText('Plan festivals.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add one' })).toBeTruthy();
    expect(screen.getByTestId('ic').closest('[aria-hidden="true"]')).toBeTruthy();
  });
  it('leaves out the subtitle and the action when none is given', () => {
    render(<EmptyState icon={<svg />} title="Nothing here" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getAllByText(/./)).toHaveLength(1);
  });
});

describe('loading placeholders', () => {
  it('names a lone skeleton as a wait, and keeps an unlabelled one out of the tree', () => {
    const { container } = render(<><Skeleton height={20} label="Loading the board" /><Skeleton height={10} /></>);
    expect(screen.getByRole('status', { name: 'Loading the board' }).getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1);
  });
  it('draws a list as one named wait with a shorter last row', () => {
    render(<SkeletonList label="Loading versions" rows={3} />);
    const list = screen.getByRole('status', { name: 'Loading versions' });
    const rows = Array.from(list.children) as HTMLElement[];
    expect(rows).toHaveLength(3);
    expect(rows[0].style.width).toBe('100%');
    expect(rows[2].style.width).toBe('72%');
  });
  it('says the wait in words for a dense line', () => {
    render(<LoadingText label="Loading documents" />);
    expect(screen.getByRole('status').textContent).toBe('Loading documents…');
  });
  it('maps radius tokens and passes lengths through', () => {
    expect(skeletonRadius('md')).toBe('var(--r-md)');
    expect(skeletonRadius(7)).toBe(7);
    expect(skeletonRadius('3px')).toBe('3px');
  });
});
