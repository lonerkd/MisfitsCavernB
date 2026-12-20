import { describe, expect, it } from 'vitest';
import { blankBeforeHeading } from './headingBlank';

const type = (before: string, ch: string, at = before.length) => {
  const after = before.slice(0, at) + ch + before.slice(at);
  return blankBeforeHeading(before, after, at + 1);
};

describe('blankBeforeHeading', () => {
  it('adds a blank line when INT. is typed straight under dialogue', () => {
    const r = type('MAYA\nHello.\nINT', '.');
    expect(r?.next).toBe('MAYA\nHello.\n\nINT.');
    expect(r?.caret).toBe(r!.next.length);
  });
  it('works for EXT, I/E and a space after the prefix', () => {
    expect(type('Rain falls.\nEXT', ' ')?.next).toBe('Rain falls.\n\nEXT ');
    expect(type('Rain falls.\nI/E', '.')?.next).toBe('Rain falls.\n\nI/E.');
  });
  it('does nothing when a blank line is already there, on the first line, or mid-word', () => {
    expect(type('Hello.\n\nINT', '.')).toBeNull();
    expect(type('INT', '.')).toBeNull();
    expect(type('Hello.\nPOINT', ' ')).toBeNull();
    expect(type('Hello.\nINTO', '.')).toBeNull();
  });
  it('ignores a paste or a deletion', () => {
    expect(blankBeforeHeading('a\nb', 'a\nINT. b', 8)).toBeNull();
    expect(blankBeforeHeading('a\nINT.', 'a\nINT', 5)).toBeNull();
  });
});
