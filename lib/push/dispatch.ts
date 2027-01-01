// Sending one notification to its person's devices (server only). Called by
// /api/push/dispatch, which the database posts to after a notification is
// written (internal.push_notification). The send itself is passed in — the
// route uses web-push; tests use a stand-in.
import type { SupabaseClient } from '@supabase/supabase-js';
import { notificationWanted, readPrefs } from '@/lib/notifications/prefs';
import { heldReason, holdPush, inDigestWindow, isUrgent, minutesSinceQuietEnd } from '@/lib/notifications/quiet';
import { pushPacing, RELEASE_WAIT_MAX_MIN, releaseWaits } from '@/lib/notifications/timing';
import { unreadCount } from '@/lib/pwa/badge';

export interface PushTarget { endpoint: string; p256dh: string; auth: string }
export type PushSend = (target: PushTarget, payload: string) => Promise<{ statusCode: number }>;

export interface PushPayload {
  id: string;
  title: string;
  body: string;
  /** Site-relative; the service worker opens it on a tap. */
  link: string;
  /** Same tag replaces an earlier notification of the kind on the device. */
  tag: string;
  /** The person's unread count, for the installed app's icon badge (lib/pwa/badge.ts); left out when it could not be read. */
  badge?: number;
}

export interface DispatchResult { sent: number; removed: number; failed: number; skipped?: 'not-found' | 'switched-off' | 'quiet-hours' | 'digest' | 'no-devices' | 'capped' | 'gap' }

/** The message a device shows: title, a short body, a link inside the app. */
export function toPayload(n: { id: string; type: string; title: string; body: string | null; link: string | null }): PushPayload {
  const link = n.link && n.link.startsWith('/') && !n.link.startsWith('//') ? n.link : '/';
  return { id: n.id, title: n.title.slice(0, 120), body: (n.body ?? '').slice(0, 300), link, tag: n.type };
}

export { unreadCount } from '@/lib/pwa/badge';

/** The payload with the badge count when there is one (JSON leaves an undefined key out). */
const withBadge = (p: PushPayload, badge: number | undefined): PushPayload => (badge === undefined ? p : { ...p, badge });

/** A push service saying the subscription is gone for good. */
const gone = (status: number) => status === 404 || status === 410;

/** Note what happened to the push on the notification itself (what the person's phone did, not what they did): when it went out, or why it did not.
 *  Best effort: a failure to write it must not undo a push that went out. Only this server writes these columns (the database ignores a client's). */
async function note(db: SupabaseClient, id: string, patch: { pushed_at: string } | { push_skipped: string }) {
  await db.from('notifications').update(patch).eq('id', id);
}
async function skip(db: SupabaseClient, id: string, why: NonNullable<DispatchResult['skipped']>): Promise<DispatchResult> {
  await note(db, id, { push_skipped: why });
  return { sent: 0, removed: 0, failed: 0, skipped: why };
}

export async function dispatchNotification(db: SupabaseClient, notificationId: string, send: PushSend, now: Date = new Date()): Promise<DispatchResult> {
  const { data: n, error } = await db.from('notifications').select('id, user_id, type, title, body, link, project_id').eq('id', notificationId).maybeSingle();
  if (error) throw error;
  if (!n) return { sent: 0, removed: 0, failed: 0, skipped: 'not-found' };

  const { data: profile, error: pErr } = await db.from('profiles').select('notification_prefs').eq('id', n.user_id).maybeSingle();
  if (pErr) throw pErr;
  const prefs = readPrefs(profile?.notification_prefs);
  // Switched off, or from a project the person muted.
  if (!notificationWanted(n, prefs)) return await skip(db, n.id, 'switched-off');
  // Quiet hours: a normal notification waits in the bell (a call sheet never does).
  const held = heldReason(n.type, prefs, now);
  if (held) return await skip(db, n.id, held);

  // Pacing: a daily cap and a minimum gap, from this person's own pushes and reading hours (a call sheet is never paced).
  if (!isUrgent(n.type)) {
    const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
    const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000).toISOString();
    const [pushed, read] = await Promise.all([
      db.from('notifications').select('pushed_at').eq('user_id', n.user_id).gt('pushed_at', dayAgo).limit(50),
      db.from('notifications').select('read_at').eq('user_id', n.user_id).gt('read_at', monthAgo).limit(500),
    ]);
    if (pushed.error) throw pushed.error;
    if (read.error) throw read.error;
    const why = pushPacing({
      type: n.type, now, tz: prefs.quiet.tz,
      // A batched release stamps many rows with one time: that is one push, not many.
      pushedAt: [...new Set((pushed.data ?? []).map((r) => r.pushed_at as string))].map((s) => new Date(s)),
      readAts: (read.data ?? []).map((r) => new Date(r.read_at as string)),
    });
    if (why) return await skip(db, n.id, why);
  }

  const { data: subs, error: sErr } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id);
  if (sErr) throw sErr;
  if (!subs?.length) return await skip(db, n.id, 'no-devices');

  const payload = JSON.stringify(withBadge(toPayload(n), await unreadCount(db, n.user_id)));
  const result: DispatchResult = { sent: 0, removed: 0, failed: 0 };
  await Promise.all(subs.map(async (s) => {
    try {
      const res = await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload);
      if (gone(res.statusCode)) throw Object.assign(new Error('gone'), { statusCode: res.statusCode });
      result.sent++;
      await db.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', s.id);
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode ?? 0;
      if (gone(status)) {
        await db.from('push_subscriptions').delete().eq('id', s.id);
        result.removed++;
      } else {
        result.failed++;
      }
    }
  }));
  await note(db, n.id, result.sent > 0 ? { pushed_at: new Date().toISOString() } : { push_skipped: 'failed' });
  return result;
}

export interface ReleaseResult { released: number; sent: number; removed: number; failed: number; skipped?: 'nothing-held' | 'quiet-hours' | 'reading-hour' | 'no-devices' | 'switched-off' }

/** What the one batched push says: how many, then each notification's own title, so it still makes sense on its own. */
export function toBatchPayload(rows: { id: string; type: string; title: string; link: string | null }[]): PushPayload {
  if (rows.length === 1) return toPayload({ ...rows[0], body: null });
  const first = rows.slice(0, 3).map((r) => r.title).join(' · ');
  const more = rows.length > 3 ? ` · and ${rows.length - 3} more` : '';
  return { id: rows[0].id, title: `${rows.length} things while you were away`.slice(0, 120), body: (first + more).slice(0, 300), link: '/community', tag: 'held-digest' };
}

/** Deliver what quiet hours held for one person as ONE push, once their quiet hours are over (and, when they asked for it, at the hour they
 *  usually read). Each row it covers is claimed first (pushed_at stamped, the marker cleared, in one statement) so it is never sent twice. Kinds the person has since switched off, and projects they have since muted, are marked and left out. */
export async function releaseHeld(db: SupabaseClient, userId: string, send: PushSend, now: Date = new Date()): Promise<ReleaseResult> {
  const none = (skipped: NonNullable<ReleaseResult['skipped']>): ReleaseResult => ({ released: 0, sent: 0, removed: 0, failed: 0, skipped });
  const { data: profile, error: pErr } = await db.from('profiles').select('notification_prefs').eq('id', userId).maybeSingle();
  if (pErr) throw pErr;
  const prefs = readPrefs(profile?.notification_prefs);
  // Still inside quiet hours: ask again later (a normal kind is held; the held rows here are never urgent ones).
  if (holdPush('held', prefs, now)) return none('quiet-hours');

  // Just after quiet hours end, what they held waits for the hour this person usually reads, when one comes soon (their own read_at).
  let waits = false;
  const sinceEnd = minutesSinceQuietEnd(prefs.quiet, now);
  if (prefs.reading_hour && sinceEnd !== null && sinceEnd < RELEASE_WAIT_MAX_MIN) {
    const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000).toISOString();
    const read = await db.from('notifications').select('read_at').eq('user_id', userId).gt('read_at', monthAgo).limit(500);
    if (read.error) throw read.error;
    waits = releaseWaits(prefs, (read.data ?? []).map((r) => new Date(r.read_at as string)), now);
  }
  const reasons = [...(waits ? [] : ['quiet-hours']), ...(inDigestWindow(prefs, now) ? ['digest'] : [])];
  if (!reasons.length) return none('reading-hour');

  const since = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const { data: rows, error } = await db.from('notifications').select('id, type, title, link, created_at, project_id')
    .eq('user_id', userId).in('push_skipped', reasons).is('pushed_at', null).gt('created_at', since).order('created_at', { ascending: true });
  if (error) throw error;
  if (!rows?.length) return none('nothing-held');

  const wanted = rows.filter((r) => notificationWanted(r, prefs));
  const off = rows.filter((r) => !notificationWanted(r, prefs));
  if (off.length) await db.from('notifications').update({ push_skipped: 'switched-off' }).in('id', off.map((r) => r.id));
  if (!wanted.length) return { ...none('switched-off'), released: 0 };

  const { data: subs, error: sErr } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId);
  if (sErr) throw sErr;
  if (!subs?.length) {
    await db.from('notifications').update({ push_skipped: 'no-devices' }).in('id', wanted.map((r) => r.id));
    return none('no-devices');
  }

  // Claim the rows before sending: one statement stamps pushed_at only where it is still empty and returns what it stamped, so a second,
  // overlapping release for the same person finds nothing left and sends nothing (no double push). A failed send hands them back below.
  const stamp = now.toISOString();
  const { data: claimed, error: cErr } = await db.from('notifications').update({ pushed_at: stamp, push_skipped: null })
    .in('id', wanted.map((r) => r.id)).is('pushed_at', null).select('id');
  if (cErr) throw cErr;
  const mine = new Set((claimed ?? []).map((r) => r.id as string));
  const batch = wanted.filter((r) => mine.has(r.id));
  if (!batch.length) return none('nothing-held');

  const payload = JSON.stringify(withBadge(toBatchPayload(batch), await unreadCount(db, userId)));
  const result: ReleaseResult = { released: 0, sent: 0, removed: 0, failed: 0 };
  await Promise.all(subs.map(async (s) => {
    try {
      const res = await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload);
      if (gone(res.statusCode)) throw Object.assign(new Error('gone'), { statusCode: res.statusCode });
      result.sent++;
      await db.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', s.id);
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode ?? 0;
      if (gone(status)) { await db.from('push_subscriptions').delete().eq('id', s.id); result.removed++; } else { result.failed++; }
    }
  }));
  const ids = batch.map((r) => r.id);
  if (result.sent > 0) {
    result.released = ids.length;
  } else {
    // Nothing reached a device: give the rows back, marked, so the bell says the phone could not be reached.
    await db.from('notifications').update({ pushed_at: null, push_skipped: 'failed' }).in('id', ids).eq('pushed_at', stamp);
  }
  return result;
}
