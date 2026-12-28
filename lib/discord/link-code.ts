// A link code ties a Discord account to the Cavern account that opens it.
// /link in Discord makes one for the person who typed it (Discord vouches for
// who that is); they open it signed in here, and the server checks the code
// before it links the two. It is signed, short-lived and names nothing else.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const LINK_CODE_TTL_MS = 15 * 60_000;
const DISCORD_ID = /^[0-9]{5,25}$/;

/** The key codes are signed with: its own secret if set, else derived from the service-role key (never sent anywhere). */
export function linkSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.DISCORD_LINK_SECRET && env.DISCORD_LINK_SECRET.length >= 16) return env.DISCORD_LINK_SECRET;
  const base = env.SUPABASE_SERVICE_ROLE_KEY;
  return base ? createHmac('sha256', base).update('cavern:discord-link:v1').digest('hex') : null;
}

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url');

/** A code for this Discord account, good for 15 minutes. */
export function makeLinkCode(discordUserId: string, secret: string, now = Date.now()): string {
  if (!DISCORD_ID.test(discordUserId)) throw new Error('Not a Discord account id');
  const payload = `${discordUserId}.${now + LINK_CODE_TTL_MS}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** The Discord account a code was made for, or null when it is malformed, forged or expired. */
export function readLinkCode(code: string | null | undefined, secret: string, now = Date.now()): string | null {
  const m = /^([0-9]{5,25})\.([0-9]{13})\.([A-Za-z0-9_-]{43})$/.exec((code ?? '').trim());
  if (!m) return null;
  const [, id, expires, sig] = m;
  const want = Buffer.from(sign(`${id}.${expires}`, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return Number(expires) >= now ? id : null;
}
