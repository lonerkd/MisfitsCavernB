// A link code ties a Cavern account to the Discord account that types it.
// Settings › Discord makes one for the signed-in person; they paste it into
// /link in Discord, and Discord vouches for who typed it. The code names only
// the Cavern account, so a code sent to someone else links their Discord to
// the sender's account, never the sender's Discord to theirs. Signed,
// short-lived, single-use (its random id is spent by discord_link_account_once),
// and checked before anything is linked.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const LINK_CODE_TTL_MS = 15 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The key codes are signed with: its own secret if set, else derived from the service-role key (never sent anywhere). */
export function linkSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.DISCORD_LINK_SECRET && env.DISCORD_LINK_SECRET.length >= 16) return env.DISCORD_LINK_SECRET;
  const base = env.SUPABASE_SERVICE_ROLE_KEY;
  return base ? createHmac('sha256', base).update('cavern:discord-link:v1').digest('hex') : null;
}

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url').slice(0, 22);

/** What a valid code names: the Cavern account and the random id that may be spent only once. */
export interface LinkGrant { userId: string; codeId: string }

/** A code for this Cavern account, good for 15 minutes and one use (its random id is spent by discord_link_account_once). */
export function makeLinkCode(userId: string, secret: string, now = Date.now()): string {
  if (!UUID.test(userId)) throw new Error('Not an account id');
  const id = randomBytes(12).toString('base64url');
  const payload = `${userId.replace(/-/g, '').toLowerCase()}.${(now + LINK_CODE_TTL_MS).toString(36)}.${id}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The Cavern account and one-use id a code was made for, or null when it is malformed, forged or expired. */
export function readLinkCode(code: string | null | undefined, secret: string, now = Date.now()): LinkGrant | null {
  const m = /^([0-9a-f]{32})\.([0-9a-z]{6,11})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{22})$/.exec((code ?? '').trim());
  if (!m) return null;
  const [, hex, expires, codeId, sig] = m;
  const want = Buffer.from(sign(`${hex}.${expires}.${codeId}`, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (parseInt(expires, 36) < now) return null;
  const userId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return { userId, codeId };
}
