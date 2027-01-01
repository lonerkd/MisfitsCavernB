import { describe, expect, it } from 'vitest';
import { LINK_CODE_TTL_MS, linkSecret, makeLinkCode, readLinkCode } from './link-code';

const secret = 'a-test-secret-long-enough';
const now = 1_766_000_000_000;
const user = '11111111-2222-4333-8444-555555555555';

describe('link codes', () => {
  it('give back the Cavern account and one-use id they were made for, until they run out', () => {
    const code = makeLinkCode(user, secret, now);
    expect(code.length).toBeLessThan(85);
    const grant = readLinkCode(code, secret, now + 1000);
    expect(grant).toEqual({ userId: user, codeId: expect.stringMatching(/^[A-Za-z0-9_-]{16}$/) });
    expect(readLinkCode(` ${code} `, secret, now)).toEqual(grant);
    expect(readLinkCode(code, secret, now + LINK_CODE_TTL_MS + 1)).toBeNull();
  });

  it('give every code its own one-use id, even made in the same millisecond', () => {
    const a = readLinkCode(makeLinkCode(user, secret, now), secret, now);
    const b = readLinkCode(makeLinkCode(user, secret, now), secret, now);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a!.codeId).not.toBe(b!.codeId);
  });

  it('refuse a code that was changed, signed with another key, or malformed', () => {
    const code = makeLinkCode(user, secret, now);
    expect(readLinkCode(code.replace('1111', '1112'), secret, now)).toBeNull();
    expect(readLinkCode(code, 'another-secret-entirely', now)).toBeNull();
    expect(readLinkCode('', secret, now)).toBeNull();
    expect(readLinkCode('nope', secret, now)).toBeNull();
    expect(() => makeLinkCode('abc', secret, now)).toThrow();
    // The id is signed too: swapping it for another valid-looking one breaks the signature.
    const id = readLinkCode(code, secret, now)!.codeId;
    const other = id === 'AAAAAAAAAAAAAAAA' ? 'BBBBBBBBBBBBBBBB' : 'AAAAAAAAAAAAAAAA';
    expect(readLinkCode(code.replace(id, other), secret, now)).toBeNull();
  });

  it('are signed with their own secret if set, else one derived from the service key, else not at all', () => {
    expect(linkSecret({ DISCORD_LINK_SECRET: 'x'.repeat(20) } as unknown as NodeJS.ProcessEnv)).toBe('x'.repeat(20));
    const derived = linkSecret({ SUPABASE_SERVICE_ROLE_KEY: 'service' } as unknown as NodeJS.ProcessEnv);
    expect(derived).toMatch(/^[0-9a-f]{64}$/);
    expect(derived).not.toContain('service');
    expect(linkSecret({} as unknown as NodeJS.ProcessEnv)).toBeNull();
  });
});
