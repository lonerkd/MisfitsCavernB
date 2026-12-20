import { describe, it, expect } from 'vitest';
import { gauge, formatBytes, FREE_PLAN } from './plan-limits';

describe('plan limits', () => {
  it('levels a gauge at 80% and 100%', () => {
    expect(gauge(10, 100).level).toBe('ok');
    expect(gauge(80, 100).level).toBe('warn');
    expect(gauge(100, 100).level).toBe('over');
    expect(gauge(1, 0).level).toBe('over');
  });
  it('formats bytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(FREE_PLAN.databaseBytes)).toBe('500 MB');
  });
});
