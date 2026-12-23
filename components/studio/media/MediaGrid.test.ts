import { describe, expect, it } from 'vitest';
import { matchesLinkage } from './MediaGrid';

// The Library's linkage filter (owner, 2026-12-10): finding what is not
// attached to anything yet, and what is in the lookbook, inside the grid.
describe('matchesLinkage', () => {
  const plain = { shared: false, board: null };
  it('all matches everything', () => {
    expect(matchesLinkage(plain, 'all', 0)).toBe(true);
  });
  it('on scenes needs a scene link', () => {
    expect(matchesLinkage(plain, 'scenes', 2)).toBe(true);
    expect(matchesLinkage(plain, 'scenes', 0)).toBe(false);
  });
  it('in lookbook is the shared flag', () => {
    expect(matchesLinkage({ shared: true, board: null }, 'lookbook', 0)).toBe(true);
    expect(matchesLinkage(plain, 'lookbook', 3)).toBe(false);
  });
  it('unfiled is no scene, no board, not shared', () => {
    expect(matchesLinkage(plain, 'unfiled', 0)).toBe(true);
    expect(matchesLinkage({ shared: false, board: 'Tone' }, 'unfiled', 0)).toBe(false);
    expect(matchesLinkage({ shared: true, board: null }, 'unfiled', 0)).toBe(false);
    expect(matchesLinkage(plain, 'unfiled', 1)).toBe(false);
  });
});
