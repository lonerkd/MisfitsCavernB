import { describe, expect, it } from 'vitest';
import { MAX_SPLIT, splitPaste } from './split';

describe('splitPaste', () => {
  it('makes one spark per line when every line is a link', () => {
    expect(splitPaste('https://a.example/1\r\n\n  http://b.example/2  \n')).toEqual({ items: ['https://a.example/1', 'http://b.example/2'], overflow: 0 });
  });
  it('keeps anything else whole, as typed', () => {
    const text = '  Idea for the opening\nhttps://a.example/ref\n';
    expect(splitPaste(text)).toEqual({ items: [text], overflow: 0 });
    expect(splitPaste('https://a.example/x see this')).toEqual({ items: ['https://a.example/x see this'], overflow: 0 });
  });
  it('takes at most fifty links and counts the rest', () => {
    const many = Array.from({ length: 53 }, (_, i) => `https://a.example/${i}`).join('\n');
    const out = splitPaste(many);
    expect(out.items).toHaveLength(MAX_SPLIT);
    expect(out.overflow).toBe(3);
  });
  it('gives nothing for a blank paste', () => {
    expect(splitPaste(' \n\r\n ')).toEqual({ items: [], overflow: 0 });
  });
});
