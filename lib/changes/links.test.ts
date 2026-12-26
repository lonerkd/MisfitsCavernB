import { describe, expect, it } from 'vitest';
import { isFromSpark, linkWords } from './links';

describe('linkWords', () => {
  it('says what each provenance link means', () => {
    expect(linkWords('added', { kind: 'derived_from', from: 'Scene 12', to: 'A kitchen at night' })).toBe('marked Scene 12 as coming from A kitchen at night');
    expect(linkWords('added', { kind: 'informed_by', from: 'A', to: 'B' })).toBe('marked A as informed by B');
    expect(linkWords('added', { kind: 'constrained_by', from: 'A', to: 'B' })).toBe('marked A as limited by B');
    expect(linkWords('added', { kind: 'released_as', from: 'A', to: 'B' })).toBe('marked A as released in B');
  });
  it('reads any other link as linked', () => {
    expect(linkWords('added', { kind: 'about', from: 'A', to: 'B' })).toBe('linked A to B');
  });
  it('reads generically when an end is hidden, the row is gone, or the link was removed', () => {
    expect(linkWords('added', { kind: 'derived_from', from: 'A', to: null })).toBe('added a link');
    expect(linkWords('added', null)).toBe('added a link');
    expect(linkWords('removed', { kind: 'derived_from', from: 'A', to: 'B' })).toBe('removed a link');
  });
});

describe('isFromSpark', () => {
  const line = (over: object) => ({ verb: 'added' as const, surface: 'sparks', thing: { table: 'project_items', rowId: 'r', label: 'x', kindWord: 'thing' }, ...over });
  it('is an added item or Library row from the sparks surface', () => {
    expect(isFromSpark(line({}))).toBe(true);
    expect(isFromSpark(line({ thing: { table: 'media', rowId: 'r', label: 'x', kindWord: 'item' } }))).toBe(true);
    expect(isFromSpark(line({ surface: 'ui' }))).toBe(false);
    expect(isFromSpark(line({ verb: 'changed' }))).toBe(false);
    expect(isFromSpark(line({ thing: { table: 'scenes', rowId: 'r', label: 'x', kindWord: 'scene' } }))).toBe(false);
  });
});
