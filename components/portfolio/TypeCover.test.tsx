// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { TypeCover } from './TypeCover';

afterEach(cleanup);

describe('TypeCover', () => {
  it('sets the title large in the piece’s accent, with the mark', () => {
    const { container } = render(<TypeCover title="Femme Fatale" accent="#e8431a" />);
    const cover = container.querySelector('[data-type-cover]') as HTMLElement;
    expect(cover.textContent).toContain('Femme Fatale');
    expect(cover.getAttribute('aria-hidden')).not.toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
    expect(cover.style.getPropertyValue('--accent')).toBe('#e8431a');
  });

  it('falls back to the theme’s accent and a title for an untitled piece', () => {
    const { container } = render(<TypeCover title="" accent="not a colour" />);
    const cover = container.querySelector('[data-type-cover]') as HTMLElement;
    expect(cover.textContent).toContain('Untitled');
    expect(cover.style.getPropertyValue('--accent')).toBe('var(--accent)');
  });
});
