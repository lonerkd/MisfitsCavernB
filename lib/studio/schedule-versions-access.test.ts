import { describe, expect, it } from 'vitest';
import { canWriteVersions } from './schedule-versions';

describe('who writes schedule versions', () => {
  it('is the owner, whatever the visibility', () => {
    expect(canWriteVersions(true, false, 'private')).toBe(true);
  });
  it('is a lead or contributor only while the project is not private', () => {
    expect(canWriteVersions(false, true, 'crew')).toBe(true);
    expect(canWriteVersions(false, true, 'private')).toBe(false);
  });
  it('is nobody else', () => {
    expect(canWriteVersions(false, false, 'public')).toBe(false);
  });
});
