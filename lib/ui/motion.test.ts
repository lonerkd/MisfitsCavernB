import { describe, expect, it } from 'vitest';
import { DUR, EASE_DISC, EASE_EXPO, SPRING, fadeUp, popIn, scrollBehavior, staggerDelay } from './motion';

describe('motion vocabulary', () => {
  it('mirrors the CSS tokens', () => {
    expect(DUR).toEqual({ fast: 0.12, med: 0.16, base: 0.2, slow: 0.3, slower: 0.5 });
    expect(EASE_EXPO).toEqual([0.16, 1, 0.3, 1]);
    expect(EASE_DISC).toEqual([0.3, 0.9, 0.3, 1]);
    expect(SPRING.morph.stiffness).toBe(420);
  });
  it('stagger caps at the twelfth item', () => {
    expect(staggerDelay(0, 0.04)).toBe(0);
    expect(staggerDelay(183, 0.04)).toBeCloseTo(0.48);
    expect(staggerDelay(-3)).toBe(0);
  });
  it('entrances exit faster than they enter; compact travels less', () => {
    expect(fadeUp().transition.duration).toBe(DUR.slow);
    expect(fadeUp(true).initial.y).toBeLessThan(fadeUp().initial.y);
    expect(popIn.transition.duration).toBe(DUR.base);
  });
  it('smooth scroll honours reduced motion', () => {
    expect(scrollBehavior(true)).toBe('auto');
    expect(scrollBehavior(false)).toBe('smooth');
  });
});
