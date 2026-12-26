// Agent sessions (BACKLOG 3.88 slice 10b; build pack 10-13, 1.4). The only module that reads a signing key, and the only
// one that reads the service-role key for agents. An agent's bearer token is looked up by its SHA-256 (the database keeps
// only that), then the server signs a one-minute token for the agent's owner with the agent's id in `cav_agent`, and the
// request runs under that token: RLS, the per-table agent rules and the meter all see the agent. The token and the
// signed token never leave this request: not in a response, a header sent back, a log line or an error body.
//
// Tokens stay off until three things are true: a signing key the database trusts is in the server's environment (the
// owner's step, O8: CAVERN_AGENT_SIGNING_JWK for a key of its own, or SUPABASE_JWT_SECRET), and the `agents` flag lets
// them through (O9). With no key, a bearer token is 401 tokens_not_enabled, as before this module.
import { createHash, createHmac, createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { flagEnv, flagOn, type FlagEnv } from '@/lib/flags';
import { ApiError } from './errors';

type Client = SupabaseClient<Database>;
type Env = Record<string, string | undefined>;

const TOKEN = /^(cav_[a-z0-9]{8})_([A-Za-z0-9_-]{43})$/;
export const SESSION_SECONDS = 60;

/** The whole token (`cav_xxxxxxxx_<43>`) from an Authorization header, or null when it is not one. */
export function parseBearer(header: string | null | undefined): { token: string; prefix: string } | null {
  // The scheme is case-insensitive (RFC 7235); the token itself is not.
  const [scheme, value, ...rest] = (header ?? '').trim().split(/\s+/);
  if (rest.length || !value || scheme.toLowerCase() !== 'bearer') return null;
  const m = TOKEN.exec(value);
  return m ? { token: `${m[1]}_${m[2]}`, prefix: m[1] } : null;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export type SigningKey =
  | { alg: 'ES256'; key: KeyObject; kid: string }
  | { alg: 'HS256'; secret: string }
  | 'off'
  | 'misconfigured';

/** The key from the environment: an agent-only ES256 key (10-K), the project's shared secret (10-L), neither, or both (refused). */
export function readSigningKey(env: Env = process.env): SigningKey {
  const jwk = env.CAVERN_AGENT_SIGNING_JWK?.trim();
  const secret = env.SUPABASE_JWT_SECRET?.trim();
  if (jwk && secret) return 'misconfigured';
  if (jwk) {
    try {
      const j = JSON.parse(jwk) as { kty?: string; crv?: string; kid?: string; d?: string };
      if (j.kty !== 'EC' || j.crv !== 'P-256' || !j.kid || !j.d) throw new Error('shape');
      return { alg: 'ES256', key: createPrivateKey({ key: j as never, format: 'jwk' }), kid: j.kid };
    } catch {
      console.error('agent signing key unreadable');
      return 'misconfigured';
    }
  }
  if (secret) return secret.length >= 32 ? { alg: 'HS256', secret } : 'misconfigured';
  return 'off';
}

let cachedKey: SigningKey | null = null;
function signingKey(): SigningKey {
  cachedKey ??= readSigningKey();
  return cachedKey;
}
/** For tests: read the environment again. */
export function forgetSigningKey(): void { cachedKey = null; }

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

/** A one-minute token for the agent's owner, carrying the agent's id, signed with the key. */
export function mintFor(key: Exclude<SigningKey, 'off' | 'misconfigured'>, ownerId: string, agentId: string, now = Math.floor(Date.now() / 1000)): string {
  const header = key.alg === 'ES256' ? { alg: 'ES256', typ: 'JWT', kid: key.kid } : { alg: 'HS256', typ: 'JWT' };
  const payload = { aud: 'authenticated', role: 'authenticated', sub: ownerId, cav_agent: agentId, iat: now - 5, exp: now + SESSION_SECONDS };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = key.alg === 'ES256'
    ? sign('sha256', Buffer.from(data), { key: key.key, dsaEncoding: 'ieee-p1363' })
    : createHmac('sha256', key.secret).update(data).digest();
  return `${data}.${b64url(sig)}`;
}

export interface AgentPrincipal { kind: 'agent'; userId: string; agentId: string }

export interface SessionDeps {
  env?: Env;
  key?: SigningKey;
  /** The service-role lookup (agent_session); injected in tests. */
  lookup?: (hash: string) => Promise<{ agent_id: string; owner_id: string } | null>;
  /** Whether the owner is an admin, for the flag's `admins` mode. */
  isAdmin?: (ownerId: string) => Promise<boolean>;
  flagEnv?: FlagEnv;
}

function serviceClient(env: Env): Client {
  const url = env.NEXT_PUBLIC_SUPABASE_URL, service = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) throw new ApiError('paused', { reason: 'signing_misconfigured' });
  return createClient<Database>(url, service, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** Who a bearer token belongs to, and a client that acts as that agent; every refusal is one of the API's errors. */
export async function resolveAgent(header: string, deps: SessionDeps = {}, headers: Record<string, string> = {}): Promise<{ principal: AgentPrincipal; client: Client }> {
  const env = deps.env ?? process.env;
  const bearer = parseBearer(header);
  if (!bearer) throw new ApiError('unauthenticated', { reason: 'malformed_token' });
  const key = deps.key ?? signingKey();
  if (key === 'off') throw new ApiError('unauthenticated', { reason: 'tokens_not_enabled' });
  if (key === 'misconfigured') throw new ApiError('paused', { reason: 'signing_misconfigured' });

  // Where the flag cannot be on for anyone, refuse before the service-role lookup (which also touches last_used_at).
  const where = deps.flagEnv ?? flagEnv(env);
  if (!flagOn('agents', { env: where, isAdmin: true })) throw new ApiError('unauthenticated', { reason: 'tokens_not_enabled' });

  const lookup = deps.lookup ?? (async (hash: string) => {
    const r = await serviceClient(env).rpc('agent_session', { p_hash: hash });
    if (r.error) throw new ApiError('internal');
    return (r.data ?? [])[0] ?? null;
  });
  const found = await lookup(hashToken(bearer.token));
  if (!found) throw new ApiError('unauthenticated', { reason: 'invalid_token' });

  let allowed = flagOn('agents', { env: where });
  if (!allowed && where === 'production') {
    const isAdmin = deps.isAdmin ?? (async (owner: string) => {
      const r = await serviceClient(env).from('profiles').select('is_admin').eq('id', owner).maybeSingle();
      return r.data?.is_admin === true;
    });
    allowed = flagOn('agents', { env: where, isAdmin: await isAdmin(found.owner_id) });
  }
  if (!allowed) throw new ApiError('unauthenticated', { reason: 'tokens_not_enabled' });

  const jwt = mintFor(key, found.owner_id, found.agent_id);
  return { principal: { kind: 'agent', userId: found.owner_id, agentId: found.agent_id }, client: agentClient(jwt, env, headers) };
}

/** A client that sends the minted token on every call; nothing is stored. */
export function agentClient(jwt: string, env: Env = process.env, headers: Record<string, string> = {}): Client {
  const url = env.NEXT_PUBLIC_SUPABASE_URL, anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new ApiError('paused', { reason: 'signing_misconfigured' });
  return createClient<Database>(url, anon, {
    accessToken: async () => jwt,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers },
  });
}
