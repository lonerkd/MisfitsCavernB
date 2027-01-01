import { describe, it, expect } from 'vitest';
import { parseStyles, withStyle, fontStyleOf, STYLED_ELEMENTS } from './element-styles';

describe('element styles', () => {
  it('reads only the listed elements and real styles', () => {
    expect(parseStyles('slug=bold;character=bolditalic;action=bold;transition=loud;dialogue=italic')).toEqual({ slug: 'bold', character: 'bolditalic' });
    expect(parseStyles('')).toEqual({});
    expect(parseStyles(undefined)).toEqual({});
  });
  it('sets and clears one element and keeps a stable order', () => {
    let s = withStyle('', 'transition', 'italic');
    s = withStyle(s, 'slug', 'bold');
    expect(s).toBe('slug=bold;transition=italic');
    expect(withStyle(s, 'slug', 'normal')).toBe('transition=italic');
    expect(withStyle('transition=italic', 'transition', 'normal')).toBe('');
  });
  it('gives the font style for a line type, normal when unstyled or not on the list', () => {
    const st = parseStyles('slug=bold');
    expect(fontStyleOf(st, 'slug')).toBe('bold');
    expect(fontStyleOf(st, 'action')).toBe('normal');
    expect(fontStyleOf(st, undefined)).toBe('normal');
  });
  it('is a short list', () => { expect(STYLED_ELEMENTS.length).toBeLessThanOrEqual(5); });
});
