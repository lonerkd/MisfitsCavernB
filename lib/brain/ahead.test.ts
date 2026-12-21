import { describe, it, expect } from 'vitest';
import { firstNeedAhead } from './ahead';

const n = (id: string) => ({ id });
describe('firstNeedAhead', () => {
  it('skips a brief need for a phase the project has left', () => {
    expect(firstNeedAhead([n('brief:development'), n('cast.missing')], 'production')?.id).toBe('cast.missing');
  });
  it('keeps a brief need for the current or a later phase', () => {
    expect(firstNeedAhead([n('brief:production')], 'production')?.id).toBe('brief:production');
    expect(firstNeedAhead([n('brief:post-production')], 'production')?.id).toBe('brief:post-production');
  });
  it('returns null when nothing is left', () => {
    expect(firstNeedAhead([n('brief:development')], 'production')).toBeNull();
  });
});
