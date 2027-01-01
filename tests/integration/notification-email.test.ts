import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { sendEmailDigest } from '@/lib/email/digest';
import type { MailMessage } from '@/lib/email/resend';
import { inEmailWindow } from '@/lib/notifications/quiet';
import { readPrefs } from '@/lib/notifications/prefs';

// BACKLOG 3.53, the daily email summary (20270101230000_notification_email_digest): emailed_at is written only by the sender; the worker
// asks for a person only when their summary is on and due and there is something unread and not yet emailed, once a day; the SQL due
// check reads a person's time and zone as the app does; and the sender emails a person only their own notifications.
let cast: Cast;
const admin = () => adminClient();
beforeAll(async () => { cast = await createCast(); });
afterAll(async () => { await destroyCast(cast); });

const hhmm = (d: Date) => d.toISOString().slice(11, 16);
const due = () => ({ email_digest: true, digest: { on: false, at: hhmm(new Date(Date.now() - 10 * 60_000)) }, quiet: { on: false, start: '22:00', end: '07:00', tz: 'UTC' } });

describe('emailed_at: only the sender writes it', () => {
  it('a person (Jordan, so Sam’s day stays clear) can neither insert nor set it on their own notification; the service role can', async () => {
    const ins = await cast.jordan.client.from('notifications').insert({ user_id: cast.jordan.id, type: 'note', title: 'Mine', emailed_at: new Date().toISOString() }).select('id, emailed_at').single();
    if (!ins.error) expect(ins.data.emailed_at).toBeNull();
    const id = (await admin().from('notifications').insert({ user_id: cast.jordan.id, type: 'note', title: 'A note' }).select('id').single()).data!.id as string;
    await cast.jordan.client.from('notifications').update({ emailed_at: new Date().toISOString(), read: true }).eq('id', id);
    expect((await admin().from('notifications').select('emailed_at, read').eq('id', id).single()).data).toEqual({ emailed_at: null, read: true });
    const when = new Date().toISOString();
    await admin().from('notifications').update({ emailed_at: when }).eq('id', id);
    await cast.jordan.client.from('notifications').update({ read: false }).eq('id', id);
    expect(new Date((await admin().from('notifications').select('emailed_at').eq('id', id).single()).data!.emailed_at as string).toISOString()).toBe(when);
  });
  it('Riley reads none of Sam’s notifications, emailed or not', async () => {
    expect((await cast.riley.client.from('notifications').select('id').eq('user_id', cast.sam.id)).data).toEqual([]);
    expect((await anonClient().from('notifications').select('id')).data ?? []).toEqual([]);
  });
});

describe('the worker asks for a person only when their summary is due (internal.email_digest_release)', () => {
  /** What the worker queues for Sam, with his prefs and notifications set up, inside a rolled-back transaction. */
  const asksFor = async (prefs: unknown, setup: (pg: Pg) => Promise<void> = async () => {}) => {
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try {
      await pg.query('begin');
      await pg.query(`delete from internal.push_config`);
      await pg.query(`insert into internal.push_config (dispatch_url, secret) values ('http://email-digest.test/api/push/dispatch', $1)`, ['z'.repeat(40)]);
      await pg.query(`update public.notifications set read = true where user_id = $1`, [cast.sam.id]);
      await pg.query(`insert into public.notifications (user_id, type, title) values ($1, 'note', 'Unread')`, [cast.sam.id]);
      await pg.query(`update public.profiles set notification_prefs = $2 where id = $1`, [cast.sam.id, JSON.stringify(prefs)]);
      await setup(pg);
      await pg.query('select internal.push_release_held()');
      const { rows } = await pg.query(`select convert_from(body, 'utf8') as body from net.http_request_queue where url like 'http://email-digest.test/%'`);
      return (rows as { body: string }[]).map((r) => JSON.parse(r.body)).filter((b) => 'email_for' in b);
    } finally {
      await pg.query('rollback');
      await pg.end();
    }
  };

  it('due, on, and something unread: asked for', async () => {
    expect(await asksFor(due())).toEqual([{ email_for: cast.sam.id }]);
  });
  it('switched off, or not the hour: not asked for', async () => {
    expect(await asksFor({ ...due(), email_digest: false })).toEqual([]);
    expect(await asksFor({ ...due(), digest: { on: false, at: hhmm(new Date(Date.now() + 120 * 60_000)) } })).toEqual([]);
  });
  it('everything read, or a summary already went out today: not asked for', async () => {
    expect(await asksFor(due(), async (pg) => { await pg.query(`update public.notifications set read = true where user_id = $1`, [cast.sam.id]); })).toEqual([]);
    expect(await asksFor(due(), async (pg) => { await pg.query(`insert into public.notifications (user_id, type, title, read, emailed_at) values ($1, 'note', 'Old', true, now() - interval '3 hours')`, [cast.sam.id]); })).toEqual([]);
  });
  it('the worker functions are not callable through the API', async () => {
    const r = await cast.sam.client.schema('internal' as never).rpc('email_digest_release' as never);
    expect(r.error).not.toBeNull();
  });
});

describe('the SQL due check reads a time and a zone as the app does', () => {
  it('hour by hour, across zones, with a time and a zone it cannot read', async () => {
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try {
      const times = ['08:00', '23:30', '00:00', '99:99'];
      const zones = ['UTC', 'America/Edmonton', 'Asia/Kolkata', 'Pacific/Chatham', 'Nowhere/Real', 'Japan'];
      const base = Date.UTC(2026, 11, 12, 0, 7);
      for (const at of times) for (const tz of zones) for (let h = 0; h < 48; h++) {
        const when = new Date(base + h * 31 * 60_000);
        const prefs = { email_digest: true, digest: { on: false, at }, quiet: { on: false, start: '22:00', end: '07:00', tz } };
        const { rows } = await pg.query('select internal.email_digest_due($1, $2) as due', [JSON.stringify(prefs), when.toISOString()]);
        expect(rows[0].due, `${at} ${tz} at ${when.toISOString()}`).toBe(inEmailWindow(readPrefs(prefs), when));
      }
      const off = await pg.query('select internal.email_digest_due($1, now()) as due', [JSON.stringify({ digest: { at: hhmm(new Date()) } })]);
      expect(off.rows[0].due).toBe(false);
    } finally {
      await pg.end();
    }
  });
});

describe('the sender emails a person only their own unread notifications', () => {
  it('Sam’s summary holds Sam’s unread ones, stamps them, and a second ask sends nothing', async () => {
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try {
      await pg.query(`update public.notifications set read = true where user_id = $1`, [cast.sam.id]);
    } finally { await pg.end(); }
    await admin().from('profiles').update({ notification_prefs: due() }).eq('id', cast.sam.id);
    const mineId = (await admin().from('notifications').insert({ user_id: cast.sam.id, type: 'note', title: 'For Sam', link: '/projects/x' }).select('id').single()).data!.id as string;
    await admin().from('notifications').insert({ user_id: cast.jordan.id, type: 'note', title: 'For Jordan' });
    const sent: MailMessage[] = [];
    const send = async (m: MailMessage) => { sent.push(m); return { ok: true, status: 200 }; };
    const r = await sendEmailDigest(admin(), cast.sam.id, send, 'https://misfitscavern.com');
    expect(r).toEqual({ emailed: 1 });
    expect(sent[0].subject).toBe('For Sam');
    expect(sent[0].text).not.toContain('For Jordan');
    expect(sent[0].text).toContain('https://misfitscavern.com/projects/x');
    expect((await admin().from('notifications').select('emailed_at').eq('id', mineId).single()).data!.emailed_at).not.toBeNull();
    expect((await sendEmailDigest(admin(), cast.sam.id, send, 'https://misfitscavern.com')).skipped).toBe('nothing-new');
    expect(sent).toHaveLength(1);
  });
});
