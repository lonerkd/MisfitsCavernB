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

  it('a strip hiding tabs on the right wears the edge fade; a fit strip never does', () => {
    for (const [key, value] of Object.entries({ scrollWidth: 700, clientWidth: 300 })) {
      Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
    }
    try {
      const { rerender } = render(
        <TabStrip label="Tools" value="a" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />,
      );
      const strip = screen.getByRole('tablist', { name: 'Tools' });
      expect(strip.className).toContain('mc-edge-fade');
      expect(strip.dataset.moreRight).toBe('true');
      rerender(<TabStrip fit label="Tools" value="a" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
      expect(strip.dataset.moreRight).toBeUndefined();
    } finally {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
    }
  });

  it('reveals the open tab by scrolling only the strip sideways, never the page', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender } = render(<TabStrip label="Tools" value="a" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    const strip = screen.getByRole('tablist', { name: 'Tools' });
    const rect = (left: number, right: number) => ({ left, right, width: right - left, top: 0, bottom: 10, height: 10, x: left, y: 0, toJSON() {} }) as DOMRect;
    Object.defineProperty(strip, 'scrollLeft', { value: 0, writable: true, configurable: true });
    strip.getBoundingClientRect = () => rect(0, 100);
    const b = screen.getByRole('tab', { name: 'B' });
    b.getBoundingClientRect = () => rect(120, 180);
    scrollIntoView.mockClear();
    rerender(<TabStrip label="Tools" value="b" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    expect(strip.scrollLeft).toBe(80);
    expect(scrollIntoView).not.toHaveBeenCalled();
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
});
