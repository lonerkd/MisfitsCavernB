import { describe, expect, it } from 'vitest';
import { before, decodeCursor, encodeCursor } from './cursor';

describe('the feed cursor', () => {
  it('round-trips, keeping a 64-bit txid exact', () => {
    const c = { txid: '18446744073709551000', id: 99182 };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
  });

  it('knows start and refuses anything that is not ours', () => {
    expect(decodeCursor('start')).toBe('start');
    expect(decodeCursor('not a cursor!')).toBeNull();
    expect(decodeCursor(Buffer.from('v2|1|2').toString('base64url'))).toBeNull();
    expect(decodeCursor(Buffer.from('v1|x|2').toString('base64url'))).toBeNull();
  });

  it('orders by transaction, then id', () => {
    expect(before({ txid: '9', id: 500 }, { txid: '10', id: 1 })).toBe(true);
    expect(before({ txid: '10', id: 1 }, { txid: '10', id: 2 })).toBe(true);
    expect(before({ txid: '10', id: 2 }, { txid: '10', id: 2 })).toBe(false);
  });
});
