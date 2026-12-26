import { describe, expect, it } from 'vitest';
import { promoteLabel } from './promote';

const link = (raw: string, meta: Record<string, unknown> = {}) => ({ key: `ik1:url:${'0'.repeat(64)}`, raw, meta });
const note = (raw: string) => ({ key: `ik1:note:${'0'.repeat(64)}`, raw, meta: {} });

describe('promoteLabel', () => {
  it('keeps the label the person gave', () => {
    expect(promoteLabel(note('anything'), 'Mine')).toBe('Mine');
  });
  it('takes a link title from its details, else the link itself', () => {
    expect(promoteLabel(link('https://example.com/x', { title: '  The   page ' }))).toBe('The page');
    expect(promoteLabel(link('https://example.com/x'))).toBe('https://example.com/x');
  });
  it('takes the first written line of a note, folded and cut to 200', () => {
    expect(promoteLabel(note('\n\n  first   line \nsecond'))).toBe('first line');
    expect([...promoteLabel(note('é'.repeat(300)))]).toHaveLength(200);
  });
});
