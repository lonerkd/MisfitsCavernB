import { describe, expect, it } from 'vitest';
import { cycleEach, expandEach, mapThroughChange, acceptEach, addCaretVertical, applyKey, blockSelect, deleteBackward, insertAt, move, normalize, selectNext, wordAt, type Range } from './multicursor';

const c = (at: number): Range => ({ anchor: at, head: at });
const s = (a: number, b: number): Range => ({ anchor: a, head: b });

describe('multi-caret editing', () => {
  it('types at every caret, each caret after its own text', () => {
    const r = insertAt('ab\ncd', [c(1), c(4)], 'X');
    expect(r.text).toBe('aXb\ncXd');
    expect(r.ranges).toEqual([c(2), c(6)]);
  });

  it('replaces every selection', () => {
    const r = insertAt('MAYA waits. MAYA runs.', [s(0, 4), s(12, 16)], 'MIA');
    expect(r.text).toBe('MIA waits. MIA runs.');
    expect(r.ranges).toEqual([c(3), c(14)]);
  });

  it('deletes backward at every caret, and never past the start', () => {
    const r = deleteBackward('ab\ncd', [c(0), c(2), c(5)]);
    expect(r.text).toBe('a\nc');
    expect(r.ranges).toEqual([c(0), c(1), c(3)]);
  });

  it('merges carets that meet', () => {
    expect(normalize('abc', [c(1), c(1), c(2)])).toEqual([c(1), c(2)]);
    expect(normalize('abcdef', [s(0, 3), s(2, 5)])).toEqual([s(0, 5)]);
    expect(deleteBackward('abc', [c(1), c(2)]).ranges).toEqual([c(0)]);
  });

  it('moves every caret, up and down keeping the column, and extends with Shift', () => {
    const t = 'abcd\nab\nabcd';
    expect(move(t, [c(3)], 'down')).toEqual([c(7)]); // line 2 is shorter: the end of it
    expect(move(t, [c(6)], 'up')).toEqual([c(1)]);
    expect(move(t, [c(1), c(6)], 'end')).toEqual([c(4), c(7)]);
    expect(move(t, [c(1)], 'right', true)).toEqual([s(1, 2)]);
    expect(move(t, [s(1, 3)], 'left')).toEqual([c(1)]);
  });

  it('adds a caret on the line below and above at the same column', () => {
    const t = 'INT. A\nEXT. B\nX';
    expect(addCaretVertical(t, [c(2)], 'down')).toEqual([c(2), c(9)]);
    expect(addCaretVertical(t, [c(2), c(9)], 'down')).toEqual([c(2), c(9), c(15)]); // clamped to the short line
    expect(addCaretVertical(t, [c(2)], 'up')).toEqual([c(2)]);
  });

  it('selects the word, then each next copy, wrapping and case-sensitive', () => {
    const t = 'MAYA\nHi.\nMaya waits.\nMAYA\nBye.';
    const first = selectNext(t, [c(1)]);
    expect(first).toEqual([s(0, 4)]);
    const second = selectNext(t, first);
    expect(second).toEqual([s(0, 4), s(21, 25)]);
    expect(selectNext(t, second)).toEqual(second); // no third MAYA; Maya is not one
    expect(selectNext('a b a', [s(4, 5)])).toEqual([s(0, 1), s(4, 5)]); // wraps
    expect(wordAt('one  two', 4)).toBeNull();
  });

  it('selects a block of the same columns across lines', () => {
    const t = 'abcdef\nab\nabcdef';
    expect(blockSelect(t, 1, 14)).toEqual([s(1, 4), s(8, 9), s(11, 14)]);
    const typed = insertAt(t, blockSelect(t, 1, 14), '');
    expect(typed.text).toBe('aef\na\naef');
  });

  it('turns keys into edits and leaves the rest alone', () => {
    expect(applyKey('ab', [c(0), c(2)], { key: '-' })?.text).toBe('-ab-');
    expect(applyKey('ab', [c(0), c(2)], { key: 'Enter' })?.text).toBe('\nab\n');
    expect(applyKey('ab', [c(0)], { key: 'z', ctrlKey: true })).toBeNull();
    expect(applyKey('ab', [c(0)], { key: 'Tab' })).toBeNull();
  });
});

describe('accepting a suggestion at every caret', () => {
  // The same reading the editor uses for one caret, cut down: a line of capitals offers the known names that start with it.
  const NAMES = ['MAYA', 'BEN'];
  const offerAt = (text: string, caret: number) => {
    const start = text.lastIndexOf('\n', caret - 1) + 1;
    const typed = text.slice(start, caret);
    if (typed.length < 2) return null;
    const items = NAMES.filter((n) => n.startsWith(typed) && n !== typed);
    return items.length ? { items, start, end: caret } : null;
  };
  const at = (text: string, needle: string, nth = 0) => {
    let i = -1;
    for (let k = 0; k <= nth; k++) i = text.indexOf(needle, i + 1);
    return i + needle.length;
  };
  const caretAt = (n: number): Range => ({ anchor: n, head: n });

  it('completes the same word at three carets, each caret landing after its own result', () => {
    const text = 'MA\nMA\nMA';
    const out = acceptEach(text, [caretAt(2), caretAt(5), caretAt(8)], 'MAYA', offerAt);
    expect(out.text).toBe('MAYA\nMAYA\nMAYA');
    expect(out.ranges).toEqual([caretAt(4), caretAt(9), caretAt(14)]);
  });

  it('replaces however much of the word each caret had typed', () => {
    const text = 'MA\nMAY\nMAYA';
    const out = acceptEach(text, [caretAt(2), caretAt(6), caretAt(12)], 'MAYA', offerAt);
    // MAYA is already whole at the last caret, so nothing is on offer there and it stays as it is.
    expect(out.text).toBe('MAYA\nMAYA\nMAYA');
    expect(out.ranges).toEqual([caretAt(4), caretAt(9), caretAt(14)]);
  });

  it('leaves a caret the item is not on offer at, and a selection, where they are', () => {
    const text = 'MA\nBE\nxx\nMA';
    const out = acceptEach(text, [caretAt(at(text, 'MA')), caretAt(at(text, 'BE')), { anchor: 6, head: 8 }, caretAt(at(text, 'MA', 1))], 'MAYA', offerAt);
    expect(out.text).toBe('MAYA\nBE\nxx\nMAYA');
    // The selection collapses to its end; no caret is lost.
    expect(out.ranges).toHaveLength(4);
  });

  it('changes nothing when no caret is offered the item', () => {
    const text = 'xx\nyy';
    const out = acceptEach(text, [caretAt(2), caretAt(5)], 'MAYA', offerAt);
    expect(out.text).toBe(text);
    expect(out.ranges).toEqual([caretAt(2), caretAt(5)]);
  });
});

describe('carets through a change made by someone else', () => {
  const at = (n: number): Range => ({ anchor: n, head: n });

  it('keeps carets before the change and moves the ones after it by its size', () => {
    // "ab\ncd\nef" with carets after each line's first letter; a co-writer adds "XYZ" at the very top.
    expect(mapThroughChange('ab\ncd\nef', 'XYZab\ncd\nef', [at(1), at(4), at(7)])).toEqual([at(4), at(7), at(10)]);
    // ...and the same words added at the end change nothing for any of them.
    expect(mapThroughChange('ab\ncd\nef', 'ab\ncd\nefXYZ', [at(1), at(4), at(7)])).toEqual([at(1), at(4), at(7)]);
  });

  it('moves only the carets after an insertion in the middle', () => {
    expect(mapThroughChange('ab\ncd\nef', 'ab\nQQcd\nef', [at(1), at(4), at(7)])).toEqual([at(1), at(6), at(9)]);
  });

  it('a caret exactly where words are inserted stays before them', () => {
    expect(mapThroughChange('ab\ncd', 'ab\nQQcd', [at(3), at(5)])).toEqual([at(3), at(7)]);
  });

  it('collapses a caret inside deleted words to the cut, and merges carets that now meet', () => {
    // "ab\ncd\nef": the whole middle line "cd\n" goes; the caret inside it lands at the cut, beside the caret that was there.
    const out = mapThroughChange('ab\ncd\nef', 'ab\nef', [at(4), at(3), at(7)]);
    expect(out).toEqual([at(3), at(4)]);
  });

  it('lands a caret inside replaced words at the end of the replacement', () => {
    expect(mapThroughChange('one two three', 'one 2 three', [at(1), at(6), at(12)])).toEqual([at(1), at(5), at(10)]);
  });

  it('carries a selection through by its two ends', () => {
    expect(mapThroughChange('ab\ncd\nef', 'XYab\ncd\nef', [s(3, 5), at(8)])).toEqual([s(5, 7), at(10)]);
  });

  it('changes nothing when the text is the same', () => {
    expect(mapThroughChange('ab', 'ab', [at(2), at(0)])).toEqual([at(0), at(2)]);
  });
});

describe('Tab at every caret', () => {
  type T = 'action' | 'character';
  const CYCLE: T[] = ['action', 'character'];
  const transform = (line: string, type: T) => (type === 'character' ? line.toUpperCase() : line.toLowerCase());
  const at = (n: number): Range => ({ anchor: n, head: n });

  it('moves every caret\'s line to the next element, each caret at the end of its line', () => {
    const text = 'maya\n\nben';
    const out = cycleEach(text, [at(2), at(8)], () => 'action', false, CYCLE, transform);
    expect(out.text).toBe('MAYA\n\nBEN');
    expect(out.ranges).toEqual([at(4), at(9)]);
  });

  it('reads each line\'s own type, and Shift goes back', () => {
    const text = 'MAYA\nben';
    const types: Record<number, T> = { 0: 'character', 1: 'action' };
    expect(cycleEach(text, [at(1), at(6)], (i) => types[i], false, CYCLE, transform).text).toBe('maya\nBEN');
    expect(cycleEach(text, [at(1), at(6)], (i) => types[i], true, CYCLE, transform).text).toBe('maya\nBEN');
  });

  it('starts the given element at a caret on an empty line, as one caret does', () => {
    const text = 'maya\n\n\nben';
    // Carets: on "maya", on the first empty line, on the second empty line.
    const out = cycleEach(text, [at(2), at(5), at(6)], () => 'action', false, CYCLE, transform, { insert: '[NEW]', at: 4 });
    expect(out.text).toBe('MAYA\n[NEW]\n[NEW]\nben');
    expect(out.ranges).toEqual([at(4), at(9), at(15)]);
  });

  it('cycles a line once when two carets are on it, and leaves an empty line alone', () => {
    const text = 'maya\n\nben';
    const out = cycleEach(text, [at(1), at(3), at(5)], () => 'action', false, CYCLE, transform);
    expect(out.text).toBe('MAYA\n\nben');
    expect(out.ranges).toEqual([at(4), at(5)]);
  });
});

describe('expanding a trigger at every caret', () => {
  // ";sig" becomes "Best,\nMaya" with the caret after "Best,"; the word must follow whitespace or the start.
  const expansionAt = (text: string, caret: number) => {
    const word = ';sig';
    const from = caret - word.length;
    if (from < 0 || text.slice(from, caret) !== word || (from > 0 && !/\s/.test(text[from - 1]))) return null;
    return { from, to: caret, insert: 'Best,\nMaya', at: 5 };
  };

  it('expands where a trigger stands, with each caret where the snippet puts it', () => {
    const text = 'a ;sig\nb ;sig';
    const out = expandEach(text, [{ anchor: 6, head: 6 }, { anchor: 13, head: 13 }], expansionAt);
    expect(out.text).toBe('a Best,\nMaya\nb Best,\nMaya');
    expect(out.ranges).toEqual([{ anchor: 7, head: 7 }, { anchor: 20, head: 20 }]);
  });

  it('leaves a caret with no trigger before it, and changes nothing when none expands', () => {
    const text = 'a ;sig\nplain';
    const out = expandEach(text, [{ anchor: 6, head: 6 }, { anchor: 12, head: 12 }], expansionAt);
    expect(out.text).toBe('a Best,\nMaya\nplain');
    const none = expandEach('x\ny', [{ anchor: 1, head: 1 }, { anchor: 3, head: 3 }], expansionAt);
    expect(none.text).toBe('x\ny');
  });
});
