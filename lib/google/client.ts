'use client';

// The browser side of a person's Google connection: what this site has set up, which account is connected and what it
// may do, and the two actions (connect or widen, disconnect). Talks only to app/api/google; never sees a token.
import { useCallback, useEffect, useState } from 'react';
import type { GoogleFeature } from './scopes';

export interface GoogleStatus {
  /** The site has an OAuth client and a sealing key. */
  configured: boolean;
  /** The site has a Places key (Maps works without a personal connection). */
  maps: boolean;
  account: { email: string; features: GoogleFeature[] } | null;
}

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error || 'Google didn’t answer. Try again.');
  return body;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  return json<GoogleStatus>(await fetch('/api/google/status', { cache: 'no-store' }));
}

/** Sends the browser to Google's consent screen for these features (plus whatever was granted before). */
export async function connectGoogle(features: GoogleFeature[], back = `${location.pathname}${location.search}`): Promise<void> {
  const { url } = await json<{ url: string }>(await fetch('/api/google/connect', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ features, back }),
  }));
  if (!url.startsWith('https://accounts.google.com/')) throw new Error('Google sign-in could not start.');
  window.location.assign(url);
}

export async function disconnectGoogle(): Promise<void> {
  await json(await fetch('/api/google/disconnect', { method: 'POST' }));
}

/** The status, loaded once, with a reload after a change. `undefined` while it loads. */
export function useGoogleStatus(): { status: GoogleStatus | null | undefined; reload: () => void } {
  const [status, setStatus] = useState<GoogleStatus | null | undefined>(undefined);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    fetchGoogleStatus().then((s) => { if (live) setStatus(s); }, () => { if (live) setStatus(null); });
    return () => { live = false; };
  }, [n]);
  return { status, reload: useCallback(() => setN((x) => x + 1), []) };
}

/** What `?google=…` on the way back from Google means, in words; null when there is nothing to say. */
export function googleOutcomeMessage(outcome: string | null): { text: string; kind: 'success' | 'error' } | null {
  switch (outcome) {
    case 'connected': return { text: 'Google connected.', kind: 'success' };
    case 'declined': return { text: 'Google wasn’t connected: the permission was declined.', kind: 'error' };
    case 'expired': return { text: 'That Google sign-in ran out. Try connecting again.', kind: 'error' };
    case 'unavailable': return { text: 'Google is not set up on this site yet.', kind: 'error' };
    case 'failed': return { text: 'Google couldn’t be connected. Try again.', kind: 'error' };
    default: return null;
  }
}

/** A Google feature call. When Google needs the person's permission for it, the error says which, so the UI can ask. */
export class GoogleNeeds extends Error {
  constructor(message: string, readonly reason: string | undefined) { super(message); }
}
async function feature<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string; reason?: string };
  if (!res.ok) throw new GoogleNeeds(body.error || 'Google didn’t answer. Try again.', body.reason);
  return body;
}
export const searchContacts = (q: string) => feature<{ contacts: import('./contacts').GoogleContact[] }>(`/api/google/contacts?q=${encodeURIComponent(q)}`).then((r) => r.contacts);
export const makeMeetLink = () => feature<{ link: string }>('/api/google/meet', { method: 'POST' }).then((r) => r.link);
export const sendGmail = (m: { to: string; subject: string; body: string }) =>
  feature<{ ok: true }>('/api/google/gmail', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) });
