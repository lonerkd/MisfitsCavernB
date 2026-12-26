// Paging for the API's lists (build pack slice 8, 2.2): newest first by a timestamp then the id, an opaque cursor, and a
// page that stops at 512 KB of JSON. A page a visibility filter shortened keeps the cursor of the raw rows it read.
import { ApiError } from './errors';
import { decodeListCursor, encodeListCursor, type ListCursor } from './cursor';

export const PAGE_BYTES = 512 * 1024;
const TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export function readCursor(raw: string | undefined): ListCursor | null {
  if (raw === undefined) return null;
  const c = decodeListCursor(raw);
  if (!c || !TS.test(c.sort)) throw new ApiError('invalid', { reason: 'bad_cursor', path: 'cursor' });
  return c;
}

/** The PostgREST filter for rows after a cursor, newest first by `col` then id (values quoted: a timestamp has `+` and `:`). */
export function afterFilter(col: string, c: ListCursor): string {
  return `${col}.lt."${c.sort}",and(${col}.eq."${c.sort}",id.lt.${c.id})`;
}

/** A page from `raw` (already one longer than `limit` when there is more): the rows kept by `keep`, within PAGE_BYTES. */
export function page<R extends { id: string }, O>(
  raw: readonly R[], limit: number, sortOf: (r: R) => string, kept: readonly O[], idOf: (o: O) => string,
): { items: O[]; next: string | null } {
  const more = raw.length > limit;
  const window = raw.slice(0, limit);
  const keptIds = new Map(kept.map((o) => [idOf(o), o]));
  const items: O[] = [];
  let bytes = 2;
  let last: R | null = null;
  for (const r of window) {
    const o = keptIds.get(r.id);
    if (o) {
      const size = Buffer.byteLength(JSON.stringify(o)) + 1;
      if (items.length && bytes + size > PAGE_BYTES) return { items, next: last ? encodeListCursor({ sort: sortOf(last), id: last.id }) : null };
      bytes += size;
      items.push(o);
    }
    last = r;
  }
  return { items, next: more && last ? encodeListCursor({ sort: sortOf(last), id: last.id }) : null };
}
