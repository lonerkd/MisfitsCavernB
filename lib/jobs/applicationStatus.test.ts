import { describe, it, expect } from 'vitest';
import { applicationStatusLabel, applicationStatusColor } from './applicationStatus';

describe('application status', () => {
  it('reads the same everywhere', () => {
    expect(applicationStatusLabel('accepted')).toBe('Accepted');
    expect(applicationStatusLabel('rejected')).toBe('Not selected');
    expect(applicationStatusLabel('pending')).toBe('Pending');
    expect(applicationStatusLabel(undefined)).toBe('Pending');
  });
  it('colours accepted and not-selected apart from pending', () => {
    expect(applicationStatusColor('accepted')).toBe('var(--ok)');
    expect(applicationStatusColor('rejected')).toBe('var(--danger)');
    expect(applicationStatusColor('pending')).toBe('var(--fg-muted)');
  });
});
