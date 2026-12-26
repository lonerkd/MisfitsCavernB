import { describe, expect, it } from 'vitest';
import { decodeListCursor, encodeListCursor } from './cursor';
import { ApiError } from './errors';
import { afterFilter, PAGE_BYTES, page, readCursor } from './list';
import { likePattern, pageSize } from './schemas';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T = '2026-12-26T02:00:00.123456+00:00';

describe('list paging', () => {
  it('a cursor round-trips and anything else is refused', () => {
    const c = { sort: T, id: id(1) };
    expect(decodeListCursor(encodeListCursor(c))).toEqual(c);
    expect(decodeListCursor('nope!')).toBeNull();
    expect(() => readCursor(encodeListCursor({ sort: 'x),or(id.gt.0', id: id(1) }))).toThrow(ApiError);
    expect(readCursor(undefined)).toBeNull();
  });

  it('the after filter quotes the timestamp', () => {
    expect(afterFilter('updated_at', { sort: T, id: id(2) })).toBe(`updated_at.lt."${T}",and(updated_at.eq."${T}",id.lt.${id(2)})`);
  });

  it('next is the last raw row read, even when the filter dropped it', () => {
    const raw = [1, 2, 3].map((n) => ({ id: id(n), at: T }));
    const out = page(raw, 2, (r) => r.at, [raw[0]], (r) => r.id);
    expect(out.items).toEqual([raw[0]]);
    expect(decodeListCursor(out.next!)).toEqual({ sort: T, id: id(2) });
    expect(page(raw.slice(0, 2), 2, (r) => r.at, raw, (r) => r.id).next).toBeNull();
  });

  it('a page stops at 512 KB with next set', () => {
    const big = 'x'.repeat(200 * 1024);
    const raw = [1, 2, 3, 4].map((n) => ({ id: id(n), at: T, big }));
    const out = page(raw, 4, (r) => r.at, raw, (r) => r.id);
    expect(out.items.length).toBe(2);
    expect(Buffer.byteLength(JSON.stringify(out.items))).toBeLessThan(PAGE_BYTES);
    expect(decodeListCursor(out.next!)!.id).toBe(id(2));
  });

  it('page size is 1 to 200, default 50, and a search escapes like wildcards', () => {
    expect(pageSize(undefined)).toBe(50);
    expect(pageSize('900')).toBe(200);
    expect(() => pageSize('0')).toThrow(ApiError);
    expect(likePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });
});
