// A push subscription's address is whatever the browser (or a person with the API) saved, and the server POSTs to it.
// It gets the same rule as a pasted link (lib/integrations/safe-fetch): https, the default port, a public host, checked
// again on the socket. Server only.
import { Agent } from 'node:https';
import { checkedUrl, guardedLookup } from '@/lib/integrations/safe-fetch';

export const pushAgent = new Agent({ lookup: guardedLookup });

/** True when the whole stack is on this machine (tests stand in a push service on 127.0.0.1). */
export const isLocalStack = (supabaseUrl: string) => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(supabaseUrl);

export async function pushEndpointAllowed(endpoint: string): Promise<boolean> {
  return (await checkedUrl(endpoint)) !== null;
}
