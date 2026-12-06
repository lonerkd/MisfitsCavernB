// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_COPY_BYTES, forgetCopies, loadCopy, saveCopy } from './live-cache';

beforeEach(() => localStorage.clear());

describe('live-cache', () => {
  it('keeps a list per account, table and scope', () => {
    expect(saveCopy('u1', 'shots', 'p1', [{ id: 'a' }], new Date('2026-12-06T09:00:00Z'))).toBe(true);
    expect(loadCopy('u1', 'shots', 'p1')).toEqual({ rows: [{ id: 'a' }], savedAt: '2026-12-06T09:00:00.000Z' });
    expect(loadCopy('u2', 'shots', 'p1')).toBeNull();
    expect(loadCopy('u1', 'scenes', 'p1')).toBeNull();
  });
  it('does not keep a list that is too big, and drops the old copy', () => {
    saveCopy('u1', 'shots', 'p1', [{ id: 'a' }]);
    expect(saveCopy('u1', 'shots', 'p1', [{ blob: 'x'.repeat(MAX_COPY_BYTES) }])).toBe(false);
    expect(loadCopy('u1', 'shots', 'p1')).toBeNull();
  });
  it('ignores a damaged copy', () => {
    localStorage.setItem('mc.live.u1.shots.p1', '{not json');
    expect(loadCopy('u1', 'shots', 'p1')).toBeNull();
  });
  it('forgets one account’s copies only', () => {
    saveCopy('u1', 'shots', 'p1', [1]); saveCopy('u2', 'shots', 'p1', [2]);
    forgetCopies('u1');
    expect(loadCopy('u1', 'shots', 'p1')).toBeNull();
    expect(loadCopy<number>('u2', 'shots', 'p1')?.rows).toEqual([2]);
  });
});
