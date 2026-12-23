// A push subscription's address is whatever the browser (or a person with the API) saved, and the server POSTs to it.
// It gets the same rule as a pasted link (lib/integrations/safe-fetch): https, the default port, a public host, checked
// again on the socket. Server only.
import { Agent } from 'node:https';
import { parse as legacyParse } from 'node:url';
import type { lookup } from 'node:dns/promises';
import webpush, { type PushSubscription, type RequestOptions } from 'web-push';
import { checkedUrl, guardedLookup } from '@/lib/integrations/safe-fetch';

export const pushAgent = new Agent({ lookup: guardedLookup });

/** True when the whole stack is on this machine (tests stand in a push service on 127.0.0.1). */
export const isLocalStack = (supabaseUrl: string) => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(supabaseUrl);

/**
 * The address to hand to web-push, or null. web-push re-reads it with the legacy url.parse, which splits some hosts
 * differently (`127.0.0.1;.example.com` is 127.0.0.1 to it, and an IP literal never reaches the socket lookup), so the
 * checked form is returned and both parsers must name the same host.
 */
export async function allowedPushEndpoint(endpoint: string, resolve?: typeof lookup): Promise<string | null> {
  const u = await checkedUrl(endpoint, resolve);
  if (!u || legacyParse(u.href).hostname !== u.hostname.replace(/^\[|\]$/g, '')) return null;
  return u.href;
}

/** Sends one push. Off a local stack the address is checked first and the socket refuses internal answers. */
export async function guardedSend(subscription: PushSubscription, payload: string, options: RequestOptions, local: boolean, resolve?: typeof lookup) {
  if (local) return webpush.sendNotification(subscription, payload, options);
  const endpoint = await allowedPushEndpoint(subscription.endpoint, resolve);
  if (!endpoint) throw new Error('Refused push endpoint');
  return webpush.sendNotification({ ...subscription, endpoint }, payload, { ...options, agent: pushAgent });
}
