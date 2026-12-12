// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import AmbientLight, { ambientBackground, OVERSIZE } from './AmbientLight';

describe('AmbientLight', () => {
  it('sits on a layer past every edge of the screen', () => {
    const { container } = render(<AmbientLight />);
    const layer = container.querySelector('[data-ambient-light]') as HTMLElement;
    expect(layer.style.position).toBe('fixed');
    for (const edge of Object.values(OVERSIZE)) expect(edge.startsWith('-')).toBe(true);
    expect(layer.getAttribute('aria-hidden')).not.toBeNull();
  });

  it('fades every glow out before the edge of its layer, so nothing is cut', () => {
    const bg = ambientBackground();
    const glows = bg.split('radial-gradient(').slice(1);
    expect(glows.length).toBeGreaterThan(0);
    for (const g of glows) {
      expect(g).toContain('closest-side');
      const fade = Number(/transparent (\d+)%\)/.exec(g)?.[1]);
      expect(fade).toBeLessThan(100);
    }
  });

  it('scales the light and keeps it in range', () => {
    expect(ambientBackground('red', 0)).toContain('red 0%');
    expect(ambientBackground('red', 2)).toBe(ambientBackground('red', 1));
  });
});
