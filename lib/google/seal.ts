// Secrets at rest and the sign-in round trip, on the server only (node:crypto).
//
// seal / unseal: AES-256-GCM with a key from GOOGLE_TOKEN_KEY, so a refresh token is never stored in the clear even in
// a table no browser can read. The output is "v1.<iv>.<tag>.<ciphertext>" in base64url.
// signState / readState: the short-lived cookie that carries who started a Google sign-in and where to go back to,
// HMAC-signed with a key derived from the same secret, so a forged or stale cookie is refused.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const b64 = (b: Buffer) => b.toString('base64url');
const unb64 = (s: string) => Buffer.from(s, 'base64url');

/** A 32-byte key from the configured secret (any length; hashed so a typed passphrase also works). */
function keyFrom(secret: string, purpose: 'seal' | 'state'): Buffer {
  if (!secret || secret.length < 16) throw new Error('GOOGLE_TOKEN_KEY is missing or shorter than 16 characters.');
  return createHash('sha256').update(`cavern-google-${purpose}:`).update(secret).digest();
}

export function seal(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret, 'seal'), iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', b64(iv), b64(cipher.getAuthTag()), b64(body)].join('.');
}

/** The plain text, or null when the value was not sealed with this secret or was changed. */
export function unseal(sealed: string, secret: string): string | null {
  const [v, iv, tag, body] = sealed.split('.');
  if (v !== 'v1' || !iv || !tag || body === undefined) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret, 'seal'), unb64(iv));
    decipher.setAuthTag(unb64(tag));
    return Buffer.concat([decipher.update(unb64(body)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export interface SignInState {
  /** The suite account that started the sign-in. */
  uid: string;
  /** PKCE verifier: the code Google returns is useless without it. */
  verifier: string;
  /** Echoed back by Google as `state`; must match. */
  nonce: string;
  /** A site-relative path to return to. */
  back: string;
  /** Expiry, ms since epoch. */
  exp: number;
}

export function signState(state: SignInState, secret: string): string {
  const body = b64(Buffer.from(JSON.stringify(state), 'utf8'));
  const mac = b64(createHmac('sha256', keyFrom(secret, 'state')).update(body).digest());
  return `${body}.${mac}`;
}

export function readState(cookie: string | undefined, secret: string, now = Date.now()): SignInState | null {
  if (!cookie) return null;
  const [body, mac] = cookie.split('.');
  if (!body || !mac) return null;
  const want = createHmac('sha256', keyFrom(secret, 'state')).update(body).digest();
  const got = unb64(mac);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const s = JSON.parse(unb64(body).toString('utf8')) as SignInState;
    if (typeof s.uid !== 'string' || typeof s.verifier !== 'string' || typeof s.nonce !== 'string' || typeof s.exp !== 'number') return null;
    if (s.exp < now) return null;
    return { ...s, back: safeBack(s.back) };
  } catch {
    return null;
  }
}

/**
 * Only a path on this site, never another origin ("//evil.test", "https://…", "/\\evil", and "/\t/evil.test", which a
 * URL parser reads as "//evil.test" because it drops tabs and new lines). The path is resolved against a placeholder
 * origin and kept only if it stays there.
 */
export function safeBack(back: unknown): string {
  if (typeof back !== 'string' || !back.startsWith('/') || back.length > 500) return '/settings';
  if (/[\u0000-\u001f\u007f\\]/.test(back)) return '/settings';
  const base = 'https://cavern.invalid';
  let url: URL;
  try { url = new URL(back, base); } catch { return '/settings'; }
  if (url.origin !== base) return '/settings';
  return `${url.pathname}${url.search}${url.hash}`;
}

/** PKCE: a random verifier and its S256 challenge. */
export function pkce(): { verifier: string; challenge: string } {
  const verifier = b64(randomBytes(48));
  return { verifier, challenge: b64(createHash('sha256').update(verifier).digest()) };
}

export const randomNonce = () => b64(randomBytes(18));
