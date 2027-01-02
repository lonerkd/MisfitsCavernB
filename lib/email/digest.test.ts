import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { absoluteLink, MAX_ITEMS, sendEmailDigest, toDigestEmail } from './digest';
import type { MailMessage } from './resend';
import { inEmailWindow } from '@/lib/notifications/quiet';
import { readPrefs } from '@/lib/notifications/prefs';

type Row = Record<string, unknown>;
/** A tiny stand-in for the query builder and the admin user lookup; updates are applied to the rows, so a second run sees the first. */
function fakeDb(tables: Record<string, Row[]>, user: { email: string | null; email_confirmed_at: string | null } = { email: 'sam@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' }) {
  const updates: { patch: Row; ids: unknown[] }[] = [];
  const db = {
    auth: { admin: { getUserById: async () => ({ data: { user }, error: null }) } },
    from(table: string) {
      let rows = tables[table] ?? [];
      let patch: Row | null = null;
      const q: Record<string, unknown> = {
        select: () => q,
        update: (p: Row) => { patch = p; return q; },
        eq: (c: string, v: unknown) => { rows = rows.filter((r) => (r[c] ?? null) === v); return q; },
        is: (c: string, v: unknown) => { rows = rows.filter((r) => (r[c] ?? null) === v); return q; },
        gt: (c: string, v: unknown) => { rows = rows.filter((r) => r[c] != null && String(r[c]) > String(v)); return q; },
        in: (c: string, vs: unknown[]) => { rows = rows.filter((r) => vs.includes(r[c])); return q; },
        order: () => q,
        limit: () => q,
        maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
        then: (res: (v: unknown) => unknown) => {
          if (patch) { for (const r of rows) Object.assign(r, patch); updates.push({ patch, ids: rows.map((r) => r.id) }); }
          return Promise.resolve({ data: rows, error: null }).then(res);
        },
      };
      return q;
    },
  } as unknown as SupabaseClient;
  return { db, updates };
}

const U = 'u1';
const APP = 'https://misfitscavern.com';
const AT8 = new Date('2026-11-23T08:10:00Z');
const n = (id: string, extra: Row = {}) => ({ id, user_id: U, type: 'note', title: `T${id}`, body: `Body ${id}`, link: `/projects/p?x=${id}`, read: false, emailed_at: null, project_id: null, created_at: '2026-11-23T02:00:00Z', ...extra });
const on = { email_digest: true, digest: { on: false, at: '08:00' }, quiet: { on: false, start: '22:00', end: '07:00', tz: 'UTC' } };
const world = (rows: Row[], prefs: Row = on) => ({ profiles: [{ id: U, notification_prefs: prefs }], notifications: rows });

describe('inEmailWindow', () => {
  it('only when switched on, in the hour after the digest time, in the person’s zone', () => {
    expect(inEmailWindow(readPrefs(on), AT8)).toBe(true);
    expect(inEmailWindow(readPrefs(on), new Date('2026-11-23T09:00:00Z'))).toBe(false);
    expect(inEmailWindow(readPrefs({ ...on, email_digest: false }), AT8)).toBe(false);
    const edmonton = readPrefs({ ...on, quiet: { ...on.quiet, tz: 'America/Edmonton' } });
    expect(inEmailWindow(edmonton, AT8)).toBe(false);
    expect(inEmailWindow(edmonton, new Date('2026-11-23T14:20:00Z'))).toBe(true); // 08:20 in Edmonton (UTC-6 all year now)
  });
  it('a one-word zone counts in UTC, as the database does', () => {
    const japan = readPrefs({ ...on, quiet: { ...on.quiet, tz: 'Japan' } });
    expect(inEmailWindow(japan, AT8)).toBe(true);
  });
  it('is off by default', () => {
    expect(readPrefs({}).email_digest).toBe(false);
  });
});

describe('toDigestEmail', () => {
  it('one notification is its own subject; several say how many', () => {
    expect(toDigestEmail([n('1')], APP).subject).toBe('T1');
    expect(toDigestEmail([n('1'), n('2')], APP).subject).toBe('2 things you have not read in the Cavern');
  });
  it('links open the place on the app, and nothing else', () => {
    expect(absoluteLink('/projects/p', APP + '/')).toBe('https://misfitscavern.com/projects/p');
    expect(absoluteLink('//evil.example/x', APP)).toBe('https://misfitscavern.com/');
    expect(absoluteLink('https://evil.example/x', APP)).toBe('https://misfitscavern.com/');
    expect(absoluteLink(null, APP)).toBe('https://misfitscavern.com/');
  });
  it('escapes what a title or body holds, and says how to turn it off', () => {
    const e = toDigestEmail([n('1', { title: '<b>Call</b> & "x"' })], APP);
    expect(e.html).toContain('&lt;b&gt;Call&lt;/b&gt; &amp; &quot;x&quot;');
    expect(e.html).not.toContain('<b>Call</b>');
    expect(e.text).toContain('https://misfitscavern.com/settings');
  });
  it('a title with a newline makes a one-line subject', () => {
    expect(toDigestEmail([n('1', { title: 'Call\nTomorrow\t ok' })], APP).subject).toBe('Call Tomorrow ok');
  });
  it('lists at most MAX_ITEMS and counts the rest', () => {
    const many = Array.from({ length: MAX_ITEMS + 4 }, (_, i) => n(String(i)));
    expect(toDigestEmail(many, APP).text).toContain('And 4 more in the bell');
  });
});

describe('sendEmailDigest', () => {
  const ok = async () => ({ ok: true, status: 200 });
  it('sends ONE email of the unread ones and stamps them', async () => {
    const rows = [n('1'), n('2'), n('3', { read: true })];
    const { db } = fakeDb(world(rows));
    const sent: MailMessage[] = [];
    const r = await sendEmailDigest(db, U, async (m) => { sent.push(m); return { ok: true, status: 200 }; }, APP, AT8);
    expect(r).toEqual({ emailed: 2 });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('sam@example.com');
    expect(sent[0].idempotencyKey).toBe(`digest-${U}-2026-11-23`);
    expect(rows[0].emailed_at).toBe(AT8.toISOString());
    expect(rows[2].emailed_at).toBeNull();
  });
  it('a second ask the same day sends nothing', async () => {
    const rows = [n('1')];
    const { db } = fakeDb(world(rows));
    await sendEmailDigest(db, U, ok, APP, AT8);
    rows.push(n('2'));
    let calls = 0;
    const r = await sendEmailDigest(db, U, async () => { calls++; return { ok: true, status: 200 }; }, APP, new Date('2026-11-23T08:40:00Z'));
    expect(r.skipped).toBe('nothing-new');
    expect(calls).toBe(0);
  });
  it('switched off, not due, or nothing new: no email', async () => {
    expect((await sendEmailDigest(fakeDb(world([n('1')], { ...on, email_digest: false })).db, U, ok, APP, AT8)).skipped).toBe('switched-off');
    expect((await sendEmailDigest(fakeDb(world([n('1')])).db, U, ok, APP, new Date('2026-11-23T12:00:00Z'))).skipped).toBe('not-due');
    expect((await sendEmailDigest(fakeDb(world([n('1', { read: true })])).db, U, ok, APP, AT8)).skipped).toBe('nothing-new');
  });
  it('leaves out a kind switched off and a muted project', async () => {
    const P = '11111111-1111-4111-8111-111111111111';
    const prefs = { ...on, kinds: { note: false }, muted: [P] };
    const rows = [n('1'), n('2', { type: 'task', project_id: P }), n('3', { type: 'task' })];
    const sent: MailMessage[] = [];
    const r = await sendEmailDigest(fakeDb(world(rows, prefs)).db, U, async (m) => { sent.push(m); return { ok: true, status: 200 }; }, APP, AT8);
    expect(r).toEqual({ emailed: 1 });
    expect(sent[0].subject).toBe('T3');
  });
  it('an address not confirmed gets nothing', async () => {
    const { db } = fakeDb(world([n('1')]), { email: 'sam@example.com', email_confirmed_at: null });
    expect((await sendEmailDigest(db, U, ok, APP, AT8)).skipped).toBe('no-address');
  });
  it('a failed send hands the rows back so the next ask can try again', async () => {
    const rows = [n('1')];
    const { db } = fakeDb(world(rows));
    const r = await sendEmailDigest(db, U, async () => ({ ok: false, status: 500 }), APP, AT8);
    expect(r.skipped).toBe('failed');
    expect(rows[0].emailed_at).toBeNull();
  });
});
