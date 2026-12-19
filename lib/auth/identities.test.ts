import { describe, expect, it } from 'vitest';
import { canDisconnect, identityLabel } from './identities';

describe('identities', () => {
  it('never lets the last way in go', () => {
    expect(canDisconnect([{ identity_id: 'a' }], { identity_id: 'a' })).toBe(false);
    expect(canDisconnect([{ identity_id: 'a' }, { identity_id: 'b' }], { identity_id: 'a' })).toBe(true);
    expect(canDisconnect([{ identity_id: 'a' }, { identity_id: 'b' }], { identity_id: 'c' })).toBe(false);
  });
  it('names providers as a person reads them', () => {
    expect(identityLabel('github')).toBe('GitHub');
    expect(identityLabel('email')).toBe('Email and password');
    expect(identityLabel('azure')).toBe('azure');
  });
});
