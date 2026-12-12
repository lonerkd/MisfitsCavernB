import { describe, it, expect } from 'vitest';
import { coverAccent, titleHash, titleSizeFor, typeCoverOf } from './type-cover';

describe('the typographic cover', () => {
  it('is the same for the same title, and differs between titles', () => {
    expect(typeCoverOf('Femme Fatale', '#e8431a')).toEqual(typeCoverOf('Femme Fatale', '#e8431a'));
    expect(typeCoverOf('Femme Fatale').background).not.toBe(typeCoverOf('Dead Line').background);
    expect(titleHash('  Dead Line ')).toBe(titleHash('dead line'));
  });

  it('sets the title in the piece’s own accent, and only a plain hex colour gets into the CSS', () => {
    expect(typeCoverOf('Room 9', '#22c55e').accent).toBe('#22c55e');
    expect(coverAccent('#abc')).toBe('#abc');
    expect(coverAccent(null)).toBe('var(--accent)');
    expect(coverAccent('red; background: url(x)')).toBe('var(--accent)');
    expect(typeCoverOf('Room 9', 'url(evil)').background).not.toContain('evil');
  });

  it('sets a short title larger than a long one', () => {
    expect(titleSizeFor('+15')).toBeGreaterThan(titleSizeFor('Live From Los Santos'));
    expect(titleSizeFor('Live From Los Santos')).toBeGreaterThan(titleSizeFor('A Very Long Title For A Documentary'));
  });

  it('copes with an empty title', () => {
    expect(typeCoverOf('').background).toContain('linear-gradient');
  });
});
