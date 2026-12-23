// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';

afterEach(cleanup);
import { FilterBar } from './FilterBar';

describe('FilterBar — the one labelled filter bar', () => {
  it('names each group, separates them, and keeps counts quiet beside the word', () => {
    const onStatus = vi.fn();
    const onRate = vi.fn();
    render(
      <FilterBar
        label="Filter jobs"
        groups={[
          {
            name: 'Status', value: 'all', onChange: onStatus,
            options: [
              { value: 'all', label: 'All', count: 12 },
              { value: 'open', label: 'Open', count: 3 },
            ],
          },
          {
            name: 'Rate', value: 'day', onChange: onRate,
            options: [
              { value: 'day', label: 'Day rate' },
              { value: 'flat', label: 'Flat' },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Filter jobs' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Status' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Rate' })).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Rate')).toBeTruthy();
    const all = screen.getByRole('button', { name: /All/ });
    expect(all.getAttribute('aria-pressed')).toBe('true');
    expect(all.textContent).toContain('12');
    fireEvent.click(screen.getByRole('button', { name: /Open/ }));
    expect(onStatus).toHaveBeenCalledWith('open');
    fireEvent.click(screen.getByRole('button', { name: 'Flat' }));
    expect(onRate).toHaveBeenCalledWith('flat');
  });

  it('link options say which is current instead of pressing', () => {
    render(
      <FilterBar
        label="Craft"
        groups={[{
          name: 'Craft', value: 'editor',
          options: [
            { value: 'all', label: 'All crafts', href: '/portfolios' },
            { value: 'editor', label: 'Editor', href: '/portfolios?craft=editor' },
          ],
        }]}
      />,
    );
    expect(screen.getByRole('link', { name: 'Editor' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('link', { name: 'All crafts' }).getAttribute('aria-current')).toBeNull();
  });
});
