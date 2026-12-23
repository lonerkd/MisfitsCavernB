import { describe, it, expect } from 'vitest';
import { coverAccent, titleHash, titleSizeFor, typeCoverOf } from './type-cover';
import { contrastRatio } from '@/lib/util/color';

describe('the typographic cover', () => {
  it('is the same for the same title, and differs between titles', () => {
    expect(typeCoverOf('The Pier', '#e8431a')).toEqual(typeCoverOf('The Pier', '#e8431a'));
    expect(typeCoverOf('The Pier').background).not.toBe(typeCoverOf('Dead Line').background);
    expect(titleHash('  Dead Line ')).toBe(titleHash('dead line'));
  });

  it('sets the title in the piece’s own accent, and only a plain hex colour gets into the CSS', () => {
    expect(typeCoverOf('Room 9', '#22c55e').accent).toBe('#22c55e');
    expect(coverAccent('#abc')).toBe('#abc');
    expect(coverAccent(null)).toBe('var(--accent)');
    expect(coverAccent('red; background: url(x)')).toBe('var(--accent)');
    expect(typeCoverOf('Room 9', 'url(evil)').background).not.toContain('evil');
  });

  it('lightens a dark accent until the title reads on the dark cover', () => {
    const dark = coverAccent('#1a1410');
    expect(dark).not.toBe('#1a1410');
    expect(contrastRatio(dark, '#1a1410')).toBeGreaterThan(3.5);
    expect(coverAccent('#f4c542')).toBe('#f4c542');
  });

  it('sets a short title larger than a long one', () => {
    expect(titleSizeFor('+15')).toBeGreaterThan(titleSizeFor('Live From Los Santos'));
    expect(titleSizeFor('Live From Los Santos')).toBeGreaterThan(titleSizeFor('A Very Long Title For A Documentary'));
  });

  it('copes with an empty title', () => {
    expect(typeCoverOf('').background).toContain('linear-gradient');
  });
});
