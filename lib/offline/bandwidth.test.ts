import { describe, expect, it } from 'vitest';
import { holdBackgroundWork } from './bandwidth';

describe('holdBackgroundWork', () => {
  it('holds on Data Saver and on 2g, never otherwise', () => {
    expect(holdBackgroundWork({ saveData: true, effectiveType: '4g' })).toBe(true);
    expect(holdBackgroundWork({ effectiveType: '2g' })).toBe(true);
    expect(holdBackgroundWork({ effectiveType: 'slow-2g' })).toBe(true);
    expect(holdBackgroundWork({ effectiveType: '3g' })).toBe(false);
    expect(holdBackgroundWork({ saveData: false, effectiveType: '4g' })).toBe(false);
  });
  it('holds nothing where the browser gives no hint', () => {
    expect(holdBackgroundWork(null)).toBe(false);
    expect(holdBackgroundWork(undefined)).toBe(false);
    expect(holdBackgroundWork({})).toBe(false);
  });
});
