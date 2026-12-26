import { describe, expect, it } from 'vitest';
import { effectiveState, isSpark } from './visible';

const gate = '2026-12-27T14:00:00Z';

describe('isSpark', () => {
  it('leaves out Capture’s rows, and paste rows made before the gate', () => {
    expect(isSpark({ source: 'capture', created_at: '2026-12-28T00:00:00Z' }, gate)).toBe(false);
    expect(isSpark({ source: 'paste', created_at: '2026-12-26T00:00:00Z' }, gate)).toBe(false);
    expect(isSpark({ source: 'paste', created_at: '2026-12-28T00:00:00Z' }, gate)).toBe(true);
    expect(isSpark({ source: 'field', created_at: '2026-12-20T00:00:00Z' }, gate)).toBe(true);
  });
  it('keeps every paste row when there is no gate yet', () => {
    expect(isSpark({ source: 'paste', created_at: '2026-12-01T00:00:00Z' }, null)).toBe(true);
  });
});

describe('effectiveState', () => {
  it('reads a promoted row whose thing was deleted as kept again, and says it was promoted', () => {
    expect(effectiveState({ state: 'promoted', promoted_item: null })).toEqual({ state: 'kept', was_promoted: true });
    expect(effectiveState({ state: 'promoted', promoted_item: 'e1' })).toEqual({ state: 'promoted', was_promoted: false });
    expect(effectiveState({ state: 'dismissed', promoted_item: null })).toEqual({ state: 'dismissed', was_promoted: false });
  });
});
