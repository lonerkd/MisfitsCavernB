import { describe, it, expect } from 'vitest';
import { readBasics, withBasic, WORLD_BASICS } from './basics';

describe('the world basics', () => {
  it('reads only the known keys and only text', () => {
    expect(readBasics({ worldBasics: { period: '1890', magic: '  ', weather: 'rain', currency: 5 } })).toEqual({ period: '1890' });
    expect(readBasics(null)).toEqual({});
    expect(readBasics({ worldBasics: 'no' })).toEqual({});
  });
  it('sets an answer and removes an emptied one', () => {
    const one = withBasic({}, 'technology', 'Steam');
    expect(one).toEqual({ technology: 'Steam' });
    expect(withBasic(one, 'technology', '  ')).toEqual({});
  });
  it('has no weather or season (owner, 2026-12-27)', () => {
    expect(WORLD_BASICS.map((b) => b.key)).not.toContain('weather' as never);
    expect(WORLD_BASICS).toHaveLength(5);
  });
});
