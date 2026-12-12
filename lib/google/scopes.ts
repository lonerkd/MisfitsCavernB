// What each Google feature in the suite asks Google for. A person connects once, and each feature adds only its own
// permission the first time it is used (incremental authorization), so an account never holds more than it needs.
// Pure: no network, no secrets.

export type GoogleFeature = 'contacts' | 'meet' | 'gmail';

/** Every connection asks who the account is, so the suite can show which Google account is connected. */
export const IDENTITY_SCOPES = ['openid', 'email'] as const;

export const FEATURE_SCOPES: Record<GoogleFeature, readonly string[]> = {
  /** Read the person's contacts, to add one as crew, cast, a vendor or a location contact. Read only. */
  contacts: ['https://www.googleapis.com/auth/contacts.readonly'],
  /** Make a Meet meeting the person owns, for a call link. Not their calendar, not other meetings. */
  meet: ['https://www.googleapis.com/auth/meetings.space.created'],
  /** Send mail as the person. Cannot read, list or delete their mail. */
  gmail: ['https://www.googleapis.com/auth/gmail.send'],
};

export const FEATURE_LABEL: Record<GoogleFeature, { name: string; what: string }> = {
  contacts: { name: 'Contacts', what: 'Pick people from your Google contacts. Read only.' },
  meet: { name: 'Meet', what: 'Make a Meet link for a call. Nothing else in your calendar.' },
  gmail: { name: 'Gmail', what: 'Send mail from your own address when you press Send. It cannot read your mail.' },
};

export const GOOGLE_FEATURES = Object.keys(FEATURE_SCOPES) as GoogleFeature[];

export const isGoogleFeature = (v: unknown): v is GoogleFeature => typeof v === 'string' && Object.prototype.hasOwnProperty.call(FEATURE_SCOPES, v);

/** The scopes to ask Google for, for these features: identity first, no repeats. */
export function scopesFor(features: readonly GoogleFeature[]): string[] {
  const out: string[] = [...IDENTITY_SCOPES];
  for (const f of features) for (const s of FEATURE_SCOPES[f]) if (!out.includes(s)) out.push(s);
  return out;
}

/** The features a set of granted scopes switches on (every scope a feature needs must be there). */
export function featuresIn(granted: readonly string[]): GoogleFeature[] {
  const have = new Set(granted);
  return GOOGLE_FEATURES.filter((f) => FEATURE_SCOPES[f].every((s) => have.has(s)));
}

/** Google returns its grant as one space-separated string; the identity scopes come back as URLs or short names. */
export function parseGrantedScopes(scope: string | undefined | null): string[] {
  return [...new Set((scope ?? '').split(/\s+/).filter(Boolean))];
}
