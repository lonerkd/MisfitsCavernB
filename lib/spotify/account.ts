// What kind of Spotify account is connected, and what a "play this" request
// looks like. The Web Playback SDK only plays for Premium accounts; a Free
// account gets Spotify's own embedded previews instead. That is a fact about
// the account, read from Spotify (`GET /me` → `product`), never assumed:
// assuming Premium left Free listeners with a dead Play button, and assuming
// Free (once the SDK refused) stuck to the next account that signed in.

import { getValidToken } from './auth';
import { parseSpotifyRef } from './refs';

export interface SpotifyAccount {
  /** Spotify's own word: 'premium', 'free' or 'open'. */
  product: string;
  isPremium: boolean;
  displayName: string | null;
}

/** The `/me` body as the suite's shape; null when it does not name a product. */
export function parseAccount(body: unknown): SpotifyAccount | null {
  const b = body as { product?: unknown; display_name?: unknown } | null | undefined;
  if (!b || typeof b.product !== 'string' || !b.product) return null;
  return {
    product: b.product,
    isPremium: b.product === 'premium',
    displayName: typeof b.display_name === 'string' && b.display_name ? b.display_name : null,
  };
}

/** Ask Spotify what account this is. Null when it cannot be asked (no token, a refusal, offline) — unknown, not Free. */
export async function fetchAccount(): Promise<SpotifyAccount | null> {
  const token = await getValidToken();
  if (!token) return null;
  try {
    const res = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return parseAccount(await res.json());
  } catch {
    return null;
  }
}

/**
 * The body `PUT /me/player/play` wants for a Spotify URI, or null for
 * something that is not one: a track or episode plays by `uris`, a playlist,
 * album, artist or show is a `context_uri`. (Substring checks played a
 * playlist whose id happened to contain "track" as a track.)
 */
export function playRequestBody(uri: string): { uris: string[] } | { context_uri: string } | null {
  // A bare URI is taken as written (ids in saved references are Spotify's to
  // judge); a link goes through the embed parser, which knows its shapes.
  const bare = /^spotify:(track|episode|playlist|album|artist|show):([A-Za-z0-9]+)$/.exec(uri.trim());
  const ref = bare ? { kind: bare[1], id: bare[2] } : parseSpotifyRef(uri);
  if (!ref) return null;
  const canonical = `spotify:${ref.kind}:${ref.id}`;
  return ref.kind === 'track' || ref.kind === 'episode' ? { uris: [canonical] } : { context_uri: canonical };
}

/** Why Spotify would not play, in words a person can act on. */
export function playFailureMessage(status: number, isPremium: boolean | null): string {
  if (status === 403) {
    return isPremium === false
      ? 'Spotify would not play that: in-app playback needs Premium. Use Preview on the row instead.'
      : 'Spotify would not play that. In-app playback needs Premium, and the account connected here may not have it — Preview on the row still works.';
  }
  if (status === 404) return 'Spotify could not find that player any more. Give it a moment, then try again.';
  if (status === 401) return 'Spotify sign-in has expired. Disconnect and connect Spotify again.';
  if (status === 429) return 'Spotify is asking us to slow down. Wait a few seconds, then try again.';
  return 'Spotify would not play that just now. Preview on the row still works.';
}
