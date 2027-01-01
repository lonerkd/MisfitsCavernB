// The daily email summary (BACKLOG 3.53, the email slice). Server only: called by /api/push/dispatch when the database's worker
// (internal.email_digest_release) asks for a person ({email_for}). One email a day, in the hour after the person's digest time, listing
// the notifications they have not read from the last day, the kinds they switched off and the projects they muted left out. Off by
// default (Settings › Notifications › Email me a daily summary). Each notification goes in at most one email: the rows are claimed first
// (emailed_at stamped only where empty, in one statement), and handed back when the send fails.
import type { SupabaseClient } from '@supabase/supabase-js';
import { notificationWanted, readPrefs } from '@/lib/notifications/prefs';
import { inEmailWindow } from '@/lib/notifications/quiet';
import type { MailMessage, MailSend } from './resend';

export const MAX_ITEMS = 30;

export interface DigestRow { id: string; type: string; title: string; body: string | null; link: string | null; project_id?: string | null }
export interface EmailDigestResult { emailed: number; skipped?: 'switched-off' | 'not-due' | 'nothing-new' | 'no-address' | 'failed' }

/** One line: newlines and control characters in a title become single spaces (a mail subject must be one line). */
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** A site-relative link made absolute on the app's own origin; anything else opens the app's home. */
export function absoluteLink(link: string | null, appUrl: string): string {
  const origin = appUrl.replace(/\/+$/, '');
  return link && link.startsWith('/') && !link.startsWith('//') ? origin + link : origin + '/';
}

/** The email itself: a subject that says how many, then each notification's own title and line, each linking to its place. */
export function toDigestEmail(rows: readonly DigestRow[], appUrl: string): Omit<MailMessage, 'to'> {
  const shown = rows.slice(0, MAX_ITEMS);
  const more = rows.length - shown.length;
  const subject = rows.length === 1 ? oneLine(rows[0].title).slice(0, 120) : `${rows.length} things you have not read in the Cavern`;
  const settings = absoluteLink('/settings', appUrl);
  const footer = `You get this once a day because "Email me a daily summary" is on in Settings › Notifications. Turn it off there: ${settings}`;
  const text = [
    ...shown.map((r) => [r.title, r.body ? r.body.slice(0, 300) : null, absoluteLink(r.link, appUrl)].filter(Boolean).join('\n')),
    ...(more > 0 ? [`And ${more} more in the bell: ${absoluteLink('/', appUrl)}`] : []),
    footer,
  ].join('\n\n');
  const li = shown.map((r) => `<li style="margin:0 0 14px"><a href="${escapeHtml(absoluteLink(r.link, appUrl))}" style="font-weight:600">${escapeHtml(r.title)}</a>${r.body ? `<br><span>${escapeHtml(r.body.slice(0, 300))}</span>` : ''}</li>`).join('');
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.45;max-width:560px">`
    + `<ul style="list-style:none;padding:0;margin:0 0 18px">${li}</ul>`
    + (more > 0 ? `<p style="margin:0 0 18px">And ${more} more in <a href="${escapeHtml(absoluteLink('/', appUrl))}">the bell</a>.</p>` : '')
    + `<p style="font-size:13px;margin:0">You get this once a day because “Email me a daily summary” is on in <a href="${escapeHtml(settings)}">Settings › Notifications</a>. Turn it off there.</p></div>`;
  return { subject, text, html };
}

/** The date (YYYY-MM-DD) of `now` in `tz`, UTC when the zone cannot be read. */
export function localDate(tz: string, now: Date): string {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
  catch { return now.toISOString().slice(0, 10); }
}

/** Send one person's daily summary, when it is due and there is something new. `now` is for tests. */
export async function sendEmailDigest(db: SupabaseClient, userId: string, send: MailSend, appUrl: string, now: Date = new Date()): Promise<EmailDigestResult> {
  const none = (skipped: NonNullable<EmailDigestResult['skipped']>): EmailDigestResult => ({ emailed: 0, skipped });
  const { data: profile, error: pErr } = await db.from('profiles').select('notification_prefs').eq('id', userId).maybeSingle();
  if (pErr) throw pErr;
  const prefs = readPrefs(profile?.notification_prefs);
  if (!prefs.email_digest) return none('switched-off');
  if (!inEmailWindow(prefs, now)) return none('not-due');

  // One summary a day, whatever asks: nothing if one went out in the last 20 hours.
  const recent = await db.from('notifications').select('id').eq('user_id', userId).gt('emailed_at', new Date(now.getTime() - 20 * 3600 * 1000).toISOString()).limit(1);
  if (recent.error) throw recent.error;
  if (recent.data?.length) return none('nothing-new');

  const since = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const { data: rows, error } = await db.from('notifications').select('id, type, title, body, link, project_id, created_at')
    .eq('user_id', userId).eq('read', false).is('emailed_at', null).gt('created_at', since).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const wanted = (rows ?? []).filter((r) => notificationWanted(r, prefs));
  if (!wanted.length) return none('nothing-new');

  // The address the person signs in with, and only once they confirmed it.
  const { data: who, error: uErr } = await db.auth.admin.getUserById(userId);
  if (uErr) throw uErr;
  const to = who?.user?.email_confirmed_at ? who.user.email : null;
  if (!to) return none('no-address');

  const stamp = now.toISOString();
  const { data: claimed, error: cErr } = await db.from('notifications').update({ emailed_at: stamp })
    .in('id', wanted.map((r) => r.id)).is('emailed_at', null).select('id');
  if (cErr) throw cErr;
  const mine = new Set((claimed ?? []).map((r) => r.id as string));
  const batch = wanted.filter((r) => mine.has(r.id));
  if (!batch.length) return none('nothing-new');

  // One key per person per day in their zone: if a timed-out send did go through, the retry below is not a second email.
  const res = await send({ to, ...toDigestEmail(batch, appUrl), idempotencyKey: `digest-${userId}-${localDate(prefs.quiet.tz, now)}` });
  if (!res.ok) {
    // Hand them back so the next ask inside the hour can try again.
    await db.from('notifications').update({ emailed_at: null }).in('id', batch.map((r) => r.id)).eq('emailed_at', stamp);
    return none('failed');
  }
  return { emailed: batch.length };
}
