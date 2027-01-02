import { supabase } from '@/lib/supabase/client';
import { VIEWER_LABEL, type HubViewer } from './posts';

// Publishing an important hub post (or an incident) is the platform-wide in-app broadcast: a database trigger writes one notification
// to every account. The admin's confirm names how many accounts that is and shows what they will see, before anything goes out.

/** How many accounts a broadcast reaches right now (every profile), or null when it could not be counted. */
export async function countBroadcastAudience(): Promise<number | null> {
  const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true });
  return error ? null : count;
}

/** What the notification will say: the title, and the body squeezed to a line the way the trigger does (280 characters). */
export function broadcastPreview(post: { title: string; body: string }): { title: string; body: string } {
  return { title: post.title.slice(0, 200), body: post.body.replace(/\s+/g, ' ').trim().slice(0, 280) };
}

/** The sentence under the confirm's title. */
export function broadcastMessage(post: { kind: string; title: string; body: string; viewer?: HubViewer | null }, audience: number | null): string {
  // A post for a narrower audience is never announced (the database refuses to mark one important): nobody is notified.
  if (post.viewer && post.viewer !== 'everyone') return `Who can see it: ${VIEWER_LABEL[post.viewer]}. It sends no notification.`;
  const who = audience === null ? 'every account' : `all ${audience.toLocaleString()} account${audience === 1 ? '' : 's'}`;
  const p = broadcastPreview(post);
  const lead = post.kind === 'incident'
    ? `An incident notifies ${who}, shows the banner across the suite, and pushes to phones.`
    : `It is marked important, so ${who} get a notification and a push where they allow it.`;
  return `${lead} They will see: “${p.title}”${p.body ? ` — ${p.body}` : ''}`;
}
