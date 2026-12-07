// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { JobsFilter } from './JobsFilter';

afterEach(cleanup);

const base = () => ({
  loading: false, total: 5, roles: ['Director', 'Gaffer'], roleCounts: { Director: 2, Gaffer: 3 }, craftByName: new Map(),
  roleFilter: '', onRole: vi.fn(), rateTypes: [{ value: 'hourly' as const, label: 'Hourly' }, { value: 'daily' as const, label: 'Day rate' }],
  rateCounts: { hourly: 2, daily: 3, fixed: 0 }, rateFilter: '' as const, onRate: vi.fn(),
});

describe('JobsFilter', () => {
  it('lists the crafts that have postings and picks one, then clears it by pressing it again', () => {
    const p = { ...base(), roleFilter: 'Gaffer' };
    render(<JobsFilter {...p} />);
    expect(screen.getByRole('button', { name: /Gaffer/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Gaffer/ }));
    expect(p.onRole).toHaveBeenCalledWith('');
    fireEvent.click(screen.getByRole('button', { name: /Director/ }));
    expect(p.onRole).toHaveBeenCalledWith('Director');
  });

  it('shows the rate filter only when there is more than one rate shape', () => {
    const { rerender } = render(<JobsFilter {...base()} />);
    fireEvent.click(screen.getByRole('button', { name: /Day rate/ }));
    rerender(<JobsFilter {...base()} rateTypes={[{ value: 'hourly', label: 'Hourly' }]} />);
    expect(screen.queryByRole('button', { name: /All Rates/ })).toBeNull();
  });

  it('keeps every chip a direct child of the rail, which the phone row relies on', () => {
    const { container } = render(<JobsFilter {...base()} />);
    const rail = container.querySelector('.mc-jobs-filter')!;
    expect(Array.from(rail.querySelectorAll('button')).every((b) => b.parentElement === rail)).toBe(true);
  });
});
