import { describe, expect, it } from 'vitest';
import { factValue, predicateOf, predicatesFor } from './predicates';

describe('predicates', () => {
  it('gives the core predicates their words and types', () => {
    expect(predicateOf('time_of_day')).toEqual({ key: 'time_of_day', words: 'time of day', type: 'text' });
    expect(predicateOf('duration').type).toBe('minutes');
    expect(predicateOf('place').type).toBe('thing');
  });
  it('lets a pack add or reword a predicate', () => {
    const pack = { bpm_feel: { words: 'feel', type: 'text' as const }, key: { words: 'musical key', type: 'text' as const } };
    expect(predicateOf('key', pack).words).toBe('musical key');
    expect(predicatesFor(pack).map((p) => p.key)).toContain('bpm_feel');
  });
  it('reads an unknown predicate as its own words', () => {
    expect(predicateOf('lens.focal_length')).toEqual({ key: 'lens.focal_length', words: 'lens focal length', type: 'text' });
  });
});

describe('factValue', () => {
  it('checks a value for its type', () => {
    expect(factValue('number', '120')).toEqual({ value: 120, error: null });
    expect(factValue('minutes', '2.5').error).toBe('This needs a whole number of minutes.');
    expect(factValue('date', '2026-12-31')).toEqual({ value: '2026-12-31', error: null });
    expect(factValue('date', '31/12/2026').value).toBeNull();
    expect(factValue('thing', 'not-an-id').value).toBeNull();
    expect(factValue('text', '  night  ')).toEqual({ value: 'night', error: null });
    expect(factValue('text', 'x'.repeat(301)).value).toBeNull();
    expect(factValue('text', '   ').error).toBe('Add a value.');
  });
});
