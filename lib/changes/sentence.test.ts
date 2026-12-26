import { describe, expect, it } from 'vitest';
import type { ChangeLine } from './projection';
import { dayHeading, sentence } from './sentence';

const line = (over: Partial<ChangeLine>): ChangeLine => ({
  key: '1', day: '2026-12-26', at: '2026-12-26T10:00:00Z',
  actor: { kind: 'person', name: 'sam', userId: 'u', agentId: null },
  verb: 'changed', thing: { table: 'scenes', rowId: 'r', label: '12. INT. KITCHEN', kindWord: 'scene' },
  fields: ['heading'], events: [1], surface: null, ...over,
});

describe('a change as a sentence', () => {
  it('names the fields that changed', () => {
    expect(sentence(line({}))).toBe('sam changed the heading of 12. INT. KITCHEN');
    expect(sentence(line({ fields: ['heading', 'number', 'time of day'] }))).toBe('sam changed the heading, number and time of day of 12. INT. KITCHEN');
    expect(sentence(line({ fields: ['a', 'b', 'c', 'd', 'e'] }))).toBe('sam changed the a, b, c and d and more of 12. INT. KITCHEN');
  });

  it('adds and removes, with the kind word when the thing is gone', () => {
    expect(sentence(line({ verb: 'added', fields: [] }))).toBe('sam added 12. INT. KITCHEN');
    expect(sentence(line({ verb: 'removed', fields: [], thing: { table: 'scenes', rowId: 'r', label: null, kindWord: 'scene' } }))).toBe('sam removed a scene');
  });

  it('a masked writer reads as The Cavern', () => {
    expect(sentence(line({ actor: { kind: 'cavern', name: 'The Cavern', userId: null, agentId: null } }))).toMatch(/^The Cavern changed/);
  });

  it('days read as Today, Yesterday or the date', () => {
    expect(dayHeading('2026-12-26', '2026-12-26', '2026-12-25')).toBe('Today');
    expect(dayHeading('2026-12-25', '2026-12-26', '2026-12-25')).toBe('Yesterday');
    expect(dayHeading('2026-12-20', '2026-12-26', '2026-12-25')).toBe('Sunday, December 20');
  });
});
