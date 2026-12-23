import { describe, expect, it } from 'vitest';
import { expandSnippet, fillMacros, normalizeTrigger, snippetAt, triggerSuggestions } from './snippets';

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

describe('snippet macros', () => {
  const now = new Date(2026, 11, 6, 9, 5);
  it('fills date, time, title and scene, and leaves what it cannot read as typed', () => {
    expect(fillMacros('{date} {time} {title} / {scene} {nope}', { now, title: ' Harbour ', scene: 'INT. LAB - DAY' }).text)
      .toBe('2026-12-06 09:05 Harbour / INT. LAB - DAY {nope}');
    expect(fillMacros('{title}{scene}', { now }).text).toBe('{title}{scene}');
  });
  it('puts the caret at {cursor} and drops the marker', () => {
    expect(fillMacros('MAYA\n({cursor})\nGo.', { now })).toEqual({ text: 'MAYA\n()\nGo.', cursor: 6 });
    expect(fillMacros('a{cursor}b{cursor}', { now })).toEqual({ text: 'ab', cursor: 1 });
    expect(fillMacros('plain', { now }).cursor).toBeNull();
  });
  it('expands with macros and lands the caret inside', () => {
    const stash = [{ trigger: 'par', text: '({cursor})' }, { trigger: 'ts', text: 'Noted {date}.' }];
    expect(expandSnippet('MAYA\n;par', 9, stash, { now })).toEqual({ next: 'MAYA\n()', caret: 6, trigger: 'par' });
    expect(expandSnippet(';ts', 3, stash, { now })?.next).toBe('Noted 2026-12-06.');
  });
});

describe('triggerSuggestions', () => {
  const stash = [{ trigger: 'fade', text: 'FADE OUT.' }, { trigger: 'fin', text: 'THE END' }, { trigger: null, text: 'untitled' }];

  it('lists every trigger after a bare ; at a word start, over the ; and nothing else', () => {
    expect(triggerSuggestions('Go ;', 4, stash)).toEqual({ items: [';fade', ';fin'], start: 3, end: 4 });
  });

  it('narrows as the word is typed, whatever its case', () => {
    expect(triggerSuggestions(';FI', 3, stash)).toEqual({ items: [';fin'], start: 0, end: 3 });
    expect(triggerSuggestions('a\n;fa', 5, stash)?.items).toEqual([';fade']);
  });

  it('stays quiet for a ; inside prose, for no match, and with no triggers', () => {
    expect(triggerSuggestions('a;', 2, stash)).toBeNull();
    expect(triggerSuggestions(';zz', 3, stash)).toBeNull();
    expect(triggerSuggestions(';', 1, [{ trigger: null, text: 'x' }])).toBeNull();
    expect(triggerSuggestions('; ', 2, stash)).toBeNull();
  });
});
