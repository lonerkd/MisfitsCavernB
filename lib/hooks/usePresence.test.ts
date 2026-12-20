import { describe, expect, it } from 'vitest';
import { withSelf } from './usePresence';

describe('withSelf', () => {
  it('counts you before the presence channel has synced', () => {
    expect([...withSelf(new Set(), 'me')]).toEqual(['me']);
  });
  it('keeps the others and does not copy when you are already there', () => {
    const ids = new Set(['me', 'you']);
    expect(withSelf(ids, 'me')).toBe(ids);
    expect(withSelf(new Set(['you']), 'me').size).toBe(2);
  });
  it('adds nobody when signed out', () => {
    expect(withSelf(new Set(), null).size).toBe(0);
  });
});
