// The events feed cursor (build pack slice 3, 3.1): opaque to clients, base64url("v1|<txid>|<id>"). `start` means from
// the oldest kept event. A txid is a 64-bit transaction id, kept as a decimal string so no precision is lost.

export interface FeedCursor { txid: string; id: number }

export function encodeCursor(c: FeedCursor): string {
  return Buffer.from(`v1|${c.txid}|${c.id}`, 'utf8').toString('base64url');
}

/** The cursor, `'start'`, or null when it is not one of ours. */
export function decodeCursor(raw: string): FeedCursor | 'start' | null {
  if (raw === 'start') return 'start';
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(raw)) return null;
  const parts = Buffer.from(raw, 'base64url').toString('utf8').split('|');
  if (parts.length !== 3 || parts[0] !== 'v1' || !/^\d{1,20}$/.test(parts[1]) || !/^\d{1,18}$/.test(parts[2])) return null;
  const id = Number(parts[2]);
  return Number.isSafeInteger(id) ? { txid: parts[1], id } : null;
}

/** Is (a.txid, a.id) before (b.txid, b.id)? */
export function before(a: FeedCursor, b: FeedCursor): boolean {
  const at = BigInt(a.txid);
  const bt = BigInt(b.txid);
  return at < bt || (at === bt && a.id < b.id);
}
