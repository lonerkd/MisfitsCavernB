import { describe, expect, it } from 'vitest';
import { expandSnippet, normalizeTrigger, snippetAt } from './snippets';

const STASH = [{ trigger: 'cold', text: 'EXT. HARBOUR - NIGHT' }, { trigger: null, text: 'unnamed' }, { trigger: 'maya', text: 'MAYA\nNot again.' }];

describe('snippet expansion', () => {
  it('replaces ;word before the caret with its snippet and puts the caret after it', () => {
    const text = 'Some action.\n\n;cold';
    expect(expandSnippet(text, text.length, STASH)).toEqual({ next: 'Some action.\n\nEXT. HARBOUR - NIGHT', caret: 34, trigger: 'cold' });
  });

  it('keeps what follows the caret, and matches the word in any case', () => {
    const text = 'He says ;MAYA and leaves.';
    const r = expandSnippet(text, 13, STASH)!;
    expect(r.next).toBe('He says MAYA\nNot again. and leaves.');
    expect(r.caret).toBe('He says MAYA\nNot again.'.length);
  });

  it('does nothing for a word without the semicolon, an unknown word, or a semicolon inside a word', () => {
    expect(expandSnippet('cold', 4, STASH)).toBeNull();
    expect(expandSnippet(';warm', 5, STASH)).toBeNull();
    expect(expandSnippet('x;cold', 6, STASH)).toBeNull();
    expect(snippetAt(`${'a'.repeat(40)};cold`, 45, STASH)).toBeNull();
  });

  it('expands at the very start of the script and after a long run of text', () => {
    expect(expandSnippet(';cold', 5, STASH)?.next).toBe('EXT. HARBOUR - NIGHT');
    const long = `${'word '.repeat(30)};cold`;
    expect(expandSnippet(long, long.length, STASH)?.next.endsWith('EXT. HARBOUR - NIGHT')).toBe(true);
  });

  it('normalises a typed trigger, and refuses one that is not a short word', () => {
    expect(normalizeTrigger(' ;Cold ')).toBe('cold');
    expect(normalizeTrigger('int-1')).toBe('int-1');
    expect(normalizeTrigger('; cold')).toBe('cold');
    expect(normalizeTrigger('two words')).toBeNull();
    expect(normalizeTrigger('')).toBeNull();
    expect(normalizeTrigger('x'.repeat(25))).toBeNull();
  });
});
