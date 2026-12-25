// The keys the delivery spec reads by name must keep the shape it reads them in.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ONE_ANSWER_KEYS, canBecomeNumber } from './check';

const source = readFileSync('lib/os/master-spec.ts', 'utf8');
const read = (fn: 'one' | 'many') => [...source.matchAll(new RegExp(`\\b${fn}\\(a, '([a-z_]+)'\\)`, 'g'))].map((m) => m[1]);
const plain = (key: string) => ({ key, options: [{}, {}] });

describe('questions the delivery spec reads', () => {
  it('keeps each single answer single', () => {
    expect(read('one').length).toBeGreaterThan(0);
    for (const key of read('one')) expect(ONE_ANSWER_KEYS, key).toContain(key);
  });

  it('never turns one into a number', () => {
    for (const key of [...read('one'), ...read('many')]) expect(canBecomeNumber(plain(key), []), key).toBe(false);
  });
});
