// The opaque cursor for the API's lists (build pack slice 8, 2.2): base64url("v1|<sort value>|<id>"), ordered by the
// sort value then the id, both descending. Anything that does not decode is a bad cursor, never a guess.
const RE = /^v1\|([^|]{1,64})\|([0-9a-f-]{36})$/;

export interface ListCursor { sort: string; id: string }

export function encodeListCursor(c: ListCursor): string {
  return Buffer.from(`v1|${c.sort}|${c.id}`, 'utf8').toString('base64url');
}

export function decodeListCursor(raw: string): ListCursor | null {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(raw)) return null;
  const m = RE.exec(Buffer.from(raw, 'base64url').toString('utf8'));
  return m ? { sort: m[1], id: m[2] } : null;
}
