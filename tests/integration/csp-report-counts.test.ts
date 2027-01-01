import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';

// CSP report counts (migration 20270101072000, BACKLOG 3.81 step 1): only an admin reads how often each directive was
// blocked at each host per day; crew, outsiders and anon see nothing, and nobody writes through the API (the report
// route writes with the service role).
let cast: Cast;
const admin = adminClient();

beforeAll(async () => {
  cast = await createCast();
  const makeAdmin = await admin.from('profiles').update({ is_admin: true }).eq('id', cast.sam.id);
  expect(makeAdmin.error).toBeNull();
  await admin.from('csp_report_counts').delete().neq('directive', '');
  const ins = await admin.from('csp_report_counts').insert([
    { directive: 'script-src', blocked_host: 'evil.example.com', day: '2027-01-01', count: 7 },
    { directive: 'connect-src', blocked_host: 'tracker.example.net', day: '2027-01-01', count: 2 },
  ]);
  expect(ins.error).toBeNull();
});
afterAll(async () => { await destroyCast(cast); });

describe('csp_report_counts', () => {
  const read = (c: Cast['sam']['client']) => c.from('csp_report_counts').select('directive, blocked_host, day, count').order('count', { ascending: false });

  it('an admin reads the counts', async () => {
    const { data, error } = await read(cast.sam.client);
    expect(error).toBeNull();
    expect(data).toEqual([
      expect.objectContaining({ directive: 'script-src', blocked_host: 'evil.example.com', day: '2027-01-01', count: 7 }),
      expect.objectContaining({ directive: 'connect-src', blocked_host: 'tracker.example.net', day: '2027-01-01', count: 2 }),
    ]);
  });

  it('crew, outsiders and anon read nothing', async () => {
    for (const client of [cast.jordan.client, cast.riley.client]) {
      expect((await read(client)).data ?? []).toEqual([]);
    }
    expect((await read(anonClient() as never)).data ?? []).toEqual([]);
  });

  it('nobody writes through the API, not even an admin', async () => {
    const row = { directive: 'img-src', blocked_host: 'x.example', day: '2027-01-01', count: 1 };
    expect((await cast.sam.client.from('csp_report_counts').insert(row)).error).not.toBeNull();
    expect((await cast.sam.client.from('csp_report_counts').update({ count: 99 }).eq('directive', 'script-src')).error).not.toBeNull();
    expect((await cast.sam.client.from('csp_report_counts').select('count').eq('blocked_host', 'evil.example.com').single()).data?.count).toBe(7);
  });
});
