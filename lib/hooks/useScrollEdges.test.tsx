import { describe, it, expect } from 'vitest';
import { scrollEdges } from '@/lib/studio/scroll-edges';

// The hook is the measuring around this pure rule; the rule is what decides which side fades.
describe('scrollEdges', () => {
  it('fades the right side at the start of a row that is wider than its box', () => { expect(scrollEdges(0, 300, 600)).toEqual({ left: false, right: true }); });
  it('fades both sides in the middle', () => { expect(scrollEdges(100, 300, 600)).toEqual({ left: true, right: true }); });
  it('fades only the left side at the end', () => { expect(scrollEdges(300, 300, 600)).toEqual({ left: true, right: false }); });
  it('fades nothing when everything fits, and forgives a pixel of slack', () => {
    expect(scrollEdges(0, 300, 300)).toEqual({ left: false, right: false });
    expect(scrollEdges(1, 300, 301)).toEqual({ left: false, right: false });
  });
});
