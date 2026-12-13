// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';

afterEach(cleanup);
import { TabStrip } from './TabStrip';

describe('TabStrip — navigation is tabs, not pills', () => {
  it('is one tablist, says where you are, and moves on click', () => {
    const onChange = vi.fn();
    render(
      <TabStrip
        label="Post views"
        value="review"
        onChange={onChange}
        options={[
          { value: 'review', label: 'Cut review' },
          { value: 'paper', label: 'Paper edit' },
          { value: 'pipeline', label: 'Finishing path' },
        ]}
      />,
    );
    expect(screen.getByRole('tablist', { name: 'Post views' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Cut review' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Paper edit' }).getAttribute('aria-selected')).toBe('false');
    fireEvent.click(screen.getByRole('tab', { name: 'Finishing path' }));
    expect(onChange).toHaveBeenCalledWith('pipeline');
  });

  it('link tabs keep the tab language for routed sections', () => {
    render(
      <TabStrip
        label="Admin sections"
        value="hub"
        options={[
          { value: 'hub', label: 'Hub', href: '/admin/hub' },
          { value: 'users', label: 'Users', href: '/admin/users' },
        ]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Hub' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Users' }).getAttribute('href')).toBe('/admin/users');
  });

  it('fill shares the width between the tabs, and is off by default', () => {
    const opts = [{ value: 'a', label: 'Scene' }, { value: 'b', label: 'Notes' }] as const;
    const { rerender } = render(<TabStrip label="Tools" value="a" options={opts} />);
    const plain = screen.getByRole('tablist', { name: 'Tools' }).className;
    rerender(<TabStrip label="Tools" value="a" options={opts} fill />);
    const filled = screen.getByRole('tablist', { name: 'Tools' }).className;
    expect(filled.split(' ').length).toBe(plain.split(' ').length + 1);
  });
});
