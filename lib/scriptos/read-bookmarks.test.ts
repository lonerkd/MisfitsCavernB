import { describe, expect, it } from 'vitest';
import { MAX_BOOKMARKS, toBookmarks, withBookmark, withoutBookmark } from './read-bookmarks';

describe('read bookmarks', () => {
  it('cleans what the script holds to lines with labels, in reading order', () => {
    expect(toBookmarks([{ line: 9, label: 'B' }, { line: 2, label: 'A' }, { line: -1, label: 'x' }, { line: 1.5, label: 'x' }, { line: 3 }, 'x', null])).toEqual([{ line: 2, label: 'A' }, { line: 9, label: 'B' }]);
    expect(toBookmarks(null)).toEqual([]);
    expect(toBookmarks({ line: 1, label: 'x' })).toEqual([]);
  });
  it('keeps one bookmark per line (marking again renames it) and stops at the limit', () => {
    const a = withBookmark([{ line: 4, label: 'Old' }], { line: 4, label: 'New' });
    expect(a).toEqual([{ line: 4, label: 'New' }]);
    const full = Array.from({ length: MAX_BOOKMARKS }, (_, i) => ({ line: i, label: 'x' }));
    expect(withBookmark(full, { line: 99, label: 'y' })).toBeNull();
    expect(withBookmark(full, { line: 3, label: 'again' })).toHaveLength(MAX_BOOKMARKS);
  });
  it('removes by line', () => {
    expect(withoutBookmark([{ line: 1, label: 'a' }, { line: 2, label: 'b' }], 1)).toEqual([{ line: 2, label: 'b' }]);
  });
});
