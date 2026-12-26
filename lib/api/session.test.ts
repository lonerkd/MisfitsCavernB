import { createHash, createHmac, createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { hashToken, mintFor, parseBearer, readSigningKey, resolveAgent, SESSION_SECONDS } from './session';

const TOKEN = `cav_ab12cd34_${'A'.repeat(43)}`;
const SECRET = 'x'.repeat(40);
const env = { NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service' };
const hs = { alg: 'HS256' as const, secret: SECRET };
const found = async () => ({ agent_id: '00000000-0000-4000-8000-0000000000aa', owner_id: '00000000-0000-4000-8000-0000000000bb' });
const parts = (jwt: string) => jwt.split('.').map((p, i) => (i < 2 ? JSON.parse(Buffer.from(p, 'base64url').toString()) : p));
async function refusal(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}

describe('the token', () => {
  it('token_shape_and_prefix_alphabet', () => {
    expect(parseBearer(`Bearer ${TOKEN}`)).toEqual({ token: TOKEN, prefix: 'cav_ab12cd34' });
    expect(parseBearer(`bearer ${TOKEN}`)?.token).toBe(TOKEN);
    for (const bad of ['', 'Bearer', `Bearer ${TOKEN} extra`, `Basic ${TOKEN}`, `Bearer cav_AB12CD34_${'A'.repeat(43)}`, `Bearer cav_ab12cd34_${'A'.repeat(42)}`, `Bearer ${TOKEN}x`, 'Bearer eyJhbGciOi.x.y']) {
      expect(parseBearer(bad), bad).toBeNull();
    }
  });
  it('hash_is_sha256_hex_of_the_whole_token', () => {
    expect(hashToken(TOKEN)).toBe(createHash('sha256').update(TOKEN, 'utf8').digest('hex'));
  });
});

describe('the signing key', () => {
  it('no_key_means_off_and_both_keys_set_is_misconfigured', () => {
    expect(readSigningKey({})).toBe('off');
    expect(readSigningKey({ SUPABASE_JWT_SECRET: SECRET, CAVERN_AGENT_SIGNING_JWK: '{}' })).toBe('misconfigured');
    expect(readSigningKey({ SUPABASE_JWT_SECRET: 'short' })).toBe('misconfigured');
    expect(readSigningKey({ SUPABASE_JWT_SECRET: SECRET })).toEqual(hs);
  });
  it('an unreadable key logs nothing of its value', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(readSigningKey({ CAVERN_AGENT_SIGNING_JWK: '{"kty":"EC","d":"secret-part"}' })).toBe('misconfigured');
    expect(log.mock.calls.flat().join(' ')).not.toContain('secret-part');
    log.mockRestore();
  });
});

describe('minting', () => {
  it('hs256_mint_verifies_with_the_same_secret', () => {
    const jwt = mintFor(hs, 'owner', 'agent', 1_000_000);
    const [h, p, sig] = jwt.split('.');
    expect(createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')).toBe(sig);
    const [header, payload] = parts(jwt);
    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(payload).toEqual({ aud: 'authenticated', role: 'authenticated', sub: 'owner', cav_agent: 'agent', iat: 1_000_000 - 5, exp: 1_000_000 + SESSION_SECONDS });
  });
  it('exp_is_sixty_seconds_after_now', () => {
    const [, payload] = parts(mintFor(hs, 'o', 'a', 1_000_000));
    expect(payload.exp).toBe(1_000_000 + SESSION_SECONDS);
    expect(payload.iat).toBe(1_000_000 - 5);
  });
  it('es256_mint_sets_kid_and_verifies_with_the_public_jwk', () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = { ...privateKey.export({ format: 'jwk' }), kid: 'agents-1' };
    const key = readSigningKey({ CAVERN_AGENT_SIGNING_JWK: JSON.stringify(jwk) });
    expect(key).toMatchObject({ alg: 'ES256', kid: 'agents-1' });
    const jwt = mintFor(key as Exclude<typeof key, string>, 'owner', 'agent');
    const [h, p, sig] = jwt.split('.');
    expect(parts(jwt)[0]).toEqual({ alg: 'ES256', typ: 'JWT', kid: 'agents-1' });
    const pub = createPublicKey(privateKey);
    expect(verify('sha256', Buffer.from(`${h}.${p}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))).toBe(true);
  });
});

describe('resolveAgent', () => {
  it('malformed_bearer_makes_no_database_call', async () => {
    const lookup = vi.fn(found);
    expect((await refusal(resolveAgent('Bearer nope', { env, key: hs, lookup }))).details).toEqual({ reason: 'malformed_token' });
    expect(lookup).not.toHaveBeenCalled();
  });
  it('no_key_means_tokens_not_enabled', async () => {
    const lookup = vi.fn(found);
    const e = await refusal(resolveAgent(`Bearer ${TOKEN}`, { env, key: 'off', lookup }));
    expect([e.status, e.details.reason]).toEqual([401, 'tokens_not_enabled']);
    expect(lookup).not.toHaveBeenCalled();
  });
  it('a misconfigured key is 503', async () => {
    expect((await refusal(resolveAgent(`Bearer ${TOKEN}`, { env, key: 'misconfigured', lookup: found }))).status).toBe(503);
  });
  it('an unknown, revoked or expired token is one answer', async () => {
    const e = await refusal(resolveAgent(`Bearer ${TOKEN}`, { env, key: hs, lookup: async () => null, flagEnv: 'local' }));
    expect([e.status, e.details.reason]).toEqual([401, 'invalid_token']);
  });
  it('flag_off_in_production_refuses_tokens_before_the_lookup', async () => {
    for (const where of ['production', 'preview'] as const) {
      const lookup = vi.fn(found);
      const e = await refusal(resolveAgent(`Bearer ${TOKEN}`, { env, key: hs, lookup, flagEnv: where, isAdmin: async () => true }));
      expect(e.details.reason).toBe('tokens_not_enabled');
      expect(lookup).not.toHaveBeenCalled();
    }
  });
  it('a token resolves to its owner and agent where the flag is on', async () => {
    const r = await resolveAgent(`Bearer ${TOKEN}`, { env, key: hs, lookup: found, flagEnv: 'local' });
    expect(r.principal).toEqual({ kind: 'agent', userId: '00000000-0000-4000-8000-0000000000bb', agentId: '00000000-0000-4000-8000-0000000000aa' });
  });
  it('token_never_in_any_error_body', async () => {
    const cases: Array<Parameters<typeof resolveAgent>[1]> = [
      { env, key: 'off', lookup: found }, { env, key: 'misconfigured', lookup: found },
      { env, key: hs, lookup: async () => null, flagEnv: 'local' }, { env, key: hs, lookup: found, flagEnv: 'production', isAdmin: async () => false },
    ];
    for (const deps of cases) {
      const body = JSON.stringify((await refusal(resolveAgent(`Bearer ${TOKEN}`, deps))).body());
      expect(body).not.toContain('cav_');
      expect(body).not.toContain('eyJ');
    }
  });
});
