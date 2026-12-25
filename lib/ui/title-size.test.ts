import { describe, expect, it } from 'vitest';
import { titleSize } from './title-size';

describe('titleSize', () => {
  it('keeps the full display size for a short title and steps down as it grows', () => {
    expect(titleSize('Kitchen')).toContain('4.4rem');
    expect(titleSize('x'.repeat(60))).toContain('3.4rem');
    expect(titleSize('x'.repeat(120))).toContain('2.6rem');
  });
});
