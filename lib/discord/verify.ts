// Discord signs every interaction it sends to the site with the
// application's Ed25519 key (https://discord.com/developers/docs/interactions/overview#setting-up-an-endpoint-validating-security-request-headers).
// A request that does not verify is answered 401 and never acted on, so
// nobody but Discord can post into the Lounge through /api/discord/interactions.
import { createPublicKey, verify } from 'node:crypto';

// The fixed DER header of an Ed25519 public key in SubjectPublicKeyInfo form; the 32 key bytes follow it.
const SPKI_ED25519 = Buffer.from('302a300506032b6570032100', 'hex');
const HEX = /^[0-9a-f]+$/i;

/** True when `signature` (hex) is the application's signature of timestamp + body. Anything malformed is false. */
export function verifyDiscordRequest(publicKeyHex: string | undefined, signatureHex: string | null, timestamp: string | null, body: string): boolean {
  if (!publicKeyHex || !signatureHex || !timestamp) return false;
  if (publicKeyHex.length !== 64 || !HEX.test(publicKeyHex) || signatureHex.length !== 128 || !HEX.test(signatureHex)) return false;
  try {
    const key = createPublicKey({ key: Buffer.concat([SPKI_ED25519, Buffer.from(publicKeyHex, 'hex')]), format: 'der', type: 'spki' });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}
