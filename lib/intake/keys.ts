// Dedupe keys for intake: a pasted link or a jotted note. Pure.
//
// What the person typed is kept verbatim in `raw`. `canonical` exists only to
// compare: surrounding whitespace trimmed and Unicode NFC (not NFKC, which
// would merge text that reads differently). Nothing else is rewritten, so
// http and https, note casing, trailing slashes, ports and query parameters
// all stay distinct. Any new rule changes keys, so it needs a new version.
//
// A key is unique within one user and project. That scope is for whoever
// stores the key to enforce; it is not hashed in.

export type IntakeKind = 'url' | 'note';
export type IntakeFlag = 'malformed_url';

export interface IntakeKey {
  kind: IntakeKind;
  raw: string;
  canonical: string;
  key: `ik1:${IntakeKind}:${string}`;
  flags: IntakeFlag[];
}

/** One word starting `http:` or `https:` is meant as a link; more words make it a note. */
const MEANT_AS_URL = /^https?:\S*$/i;
// The URL parser repairs a missing or extra slash and backslashes; those count as malformed here.
const WELL_FORMED_START = /^https?:\/\/[^/\\?#]/i;

function isUrl(text: string): boolean {
  if (!WELL_FORMED_START.test(text) || text.includes('\\')) return false;
  try {
    new URL(text);
    return true;
  } catch {
    return false;
  }
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The key for one piece of intake, or null when there is nothing in it. */
export async function intakeKey(raw: string): Promise<IntakeKey | null> {
  const canonical = raw.trim().normalize('NFC');
  if (!canonical) return null;
  const meantAsUrl = MEANT_AS_URL.test(canonical);
  const kind: IntakeKind = meantAsUrl && isUrl(canonical) ? 'url' : 'note';
  return {
    kind,
    raw,
    canonical,
    key: `ik1:${kind}:${await sha256Hex(canonical)}`,
    flags: meantAsUrl && kind === 'note' ? ['malformed_url'] : [],
  };
}
