import { describe, it, expect } from 'vitest';
import { putBackAt } from './undo-list';

describe('putBackAt', () => {
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  it('puts the entry back where it was', () => {
    expect(putBackAt([a, c], b, 1)).toEqual([a, b, c]);
  });
  it('keeps what changed meanwhile and goes to the end when the list is now shorter', () => {
    expect(putBackAt([a], c, 2)).toEqual([a, c]);
  });
  it('refuses, rather than duplicating, when it is already back', () => {
    expect(() => putBackAt([a, b], b, 0)).toThrow(/already back/);
  });
});
