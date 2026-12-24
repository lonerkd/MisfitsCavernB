import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, adminClient, type Cast } from './support/personas';

// The suite's own error log: anyone can report (signed in or not), fields are
// trimmed, reporting is rate-limited, and only admins can read or clear it.
let cast: Cast;
const TAG = `it-${Date.now().toString(36)}`;

beforeAll(async () => {
  cast = await createCast();
  expect((await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.sam.id)).error).toBeNull();
});
afterAll(async () => {
  await adminClient().from('client_errors').delete().like('message', `%${TAG}%`);
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.sam.id);
  await destroyCast(cast);
});

const report = (client: ReturnType<typeof anonClient>, message: string, over: Partial<Record<string, string>> = {}) =>
  client.rpc('report_client_error', {
    p_kind: 'window', p_message: message, p_stack: 'at x (a.js:1:1)', p_path: '/studio', p_digest: '', p_release: 'test', p_user_agent: 'vitest',
    ...over,
  } as never);

const logged = async (like: string) => (await adminClient().from('client_errors').select('*').like('message', `%${like}%`)).data ?? [];

describe('reporting', () => {
  it('signed-in and signed-out visitors can report; the reporter is recorded', async () => {
    expect((await report(cast.jordan.client, `crew boom ${TAG}`)).error).toBeNull();
    expect((await report(anonClient(), `anon boom ${TAG}`)).error).toBeNull();
    const [crew] = await logged(`crew boom ${TAG}`);
    const [anon] = await logged(`anon boom ${TAG}`);
    expect(crew).toMatchObject({ user_id: cast.jordan.id, kind: 'window', path: '/studio', release: 'test' });
    expect(anon.user_id).toBeNull();
  });

  it('trims oversized fields and ignores junk without failing the caller', async () => {
    expect((await report(cast.riley.client, `${TAG} ${'x '.repeat(1500)}`, { p_path: '/' + 'p'.repeat(900) })).error).toBeNull();
    const [row] = await logged(`${TAG} x x x`);
    expect(row.message).toHaveLength(1000);
    expect(row.path).toHaveLength(300);
    expect((await report(cast.riley.client, `bad kind ${TAG}`, { p_kind: 'drop table' })).error).toBeNull();
    expect((await report(cast.riley.client, '   ')).error).toBeNull();
    expect(await logged(`bad kind ${TAG}`)).toEqual([]);
  });

  it('stores a share page without its token, and the message redacted too', async () => {
    const link = '0f8b6c1e-2a4d-4c3b-9e7f-5a1d2c3b4e5f';
    const sent = await report(cast.jordan.client, `message ${TAG} for jo@example.com at https://app.example.com/shared/${link}`, { p_path: `/review/${link}` });
    expect(sent.error).toBeNull();
    const [row] = await adminClient().from('client_errors').select('message, path').like('message', `message ${TAG}%`).then((r) => r.data ?? []);
    expect(row).toEqual({ message: `message ${TAG} for [email] at [origin]/[token]`, path: '/review/[token]' });
  });

  it('redacts for a caller that skips the app: a query in the path, a calendar link, a message of only a query', async () => {
    const link = '0f8b6c1e-2a4d-4c3b-9e7f-5a1d2c3b4e5f';
    const message = `calendar ${TAG} https://app.example.com/api/calendar/${link}.ics on production_elements_project_id_kind_name_key`;
    expect((await report(cast.jordan.client, message, { p_path: `/studio?code=secret#frag` })).error).toBeNull();
    const [row] = await logged(`calendar ${TAG}`);
    expect(row).toMatchObject({ message: `calendar ${TAG} [origin]/[token].ics on production_elements_project_id_kind_name_key`, path: '/studio' });
    expect((await report(cast.jordan.client, `query ${TAG} GET /x?download&code=abc and x?.name`, {})).error).toBeNull();
    expect((await logged(`query ${TAG}`))[0].message).toBe(`query ${TAG} GET /x and x?.name`);
    expect((await report(cast.jordan.client, '?a=1', { p_path: `/only-${TAG}` })).error).toBeNull();
    const only = await adminClient().from('client_errors').select('message').eq('path', `/only-${TAG}`);
    expect(only.data).toEqual([{ message: '[redacted]' }]);
    await adminClient().from('client_errors').delete().eq('path', `/only-${TAG}`);
  });

  it('stores the stack redacted: no origin, path, query string, token or email', async () => {
    const jwt = ['eyJ' + 'hbGciOiJIUzI1NiJ9', 'eyJ' + 'zdWIiOiIxMjM0NTY3ODkwIn0', 'x'.repeat(43)].join('.') // a fake token, built so secret scanners do not flag a literal;
    const stack = [
      'Error: boom',
      '    at render (https://app.example.com/_next/static/chunks/page-1a2b.js?access_token=SECRETQ&v=1:10:5)',
      '    at run (C:\\Users\\sam\\app\\lib\\run.ts:3:9)',
      '    at go (/home/runner/work/app/lib/go.ts:7:1)',
      `    at who (jo.smith+x@mail.example.com ${jwt} ${'ab12'.repeat(10)})`,
    ].join('\n');
    expect((await report(cast.jordan.client, `redact ${TAG}`, { p_stack: stack })).error).toBeNull();
    const [row] = await logged(`redact ${TAG}`);
    expect(row.stack).toBe([
      'Error: boom',
      '    at render ([origin]/page-1a2b.js:10:5)',
      '    at run (/run.ts:3:9)',
      '    at go (/go.ts:7:1)',
      '    at who ([email] [token] [token])',
    ].join('\n'));
    for (const secret of ['example.com', '?', 'SECRETQ', 'Users', 'runner', 'eyJ', 'jo.smith']) {
      expect(row.stack).not.toContain(secret);
    }
  });

  it('one person can’t flood it', async () => {
    for (let i = 0; i < 25; i++) await report(cast.riley.client, `flood ${i} ${TAG}`);
    const rows = (await adminClient().from('client_errors').select('id').eq('user_id', cast.riley.id).gte('created_at', new Date(Date.now() - 60_000).toISOString())).data ?? [];
    expect(rows.length).toBeLessThanOrEqual(20);
  });

  it('everyone signed out together gets 10 a minute', async () => {
    for (let i = 0; i < 15; i++) await report(anonClient(), `anon flood ${i} ${TAG}`);
    expect((await logged(`anon flood`)).filter((r) => r.message.includes(TAG)).length).toBeLessThanOrEqual(10);
  });

  it('whoever sends them, a day holds at most 2,000 and the log 10,000', async () => {
    // Fill the day to the cap with rows the service role writes, then report: nothing more is kept.
    const filler = Array.from({ length: 2000 }, (_, i) => ({ kind: 'window', message: `filler ${i} ${TAG}` }));
    for (let i = 0; i < filler.length; i += 500) {
      expect((await adminClient().from('client_errors').insert(filler.slice(i, i + 500) as never)).error).toBeNull();
    }
    expect((await report(cast.jordan.client, `past the day ${TAG}`)).error).toBeNull();
    expect(await logged(`past the day ${TAG}`)).toEqual([]);
    // Older rows count toward the 10,000 kept, not the day.
    await adminClient().from('client_errors').update({ created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() } as never).like('message', `filler %${TAG}%`);
    const more = Array.from({ length: 8000 }, (_, i) => ({ kind: 'window', message: `old ${i} ${TAG}`, created_at: new Date(Date.now() - 3 * 86_400_000).toISOString() }));
    for (let i = 0; i < more.length; i += 1000) {
      expect((await adminClient().from('client_errors').insert(more.slice(i, i + 1000) as never)).error).toBeNull();
    }
    expect((await report(cast.jordan.client, `past the total ${TAG}`)).error).toBeNull();
    expect(await logged(`past the total ${TAG}`)).toEqual([]);
    await adminClient().from('client_errors').delete().or(`message.like.filler %${TAG}%,message.like.old %${TAG}%`);
  });

  it('nobody writes to the table directly', async () => {
    const direct = await cast.jordan.client.from('client_errors').insert({ kind: 'window', message: `direct ${TAG}` } as never);
    expect(direct.error).not.toBeNull();
  });
});

describe('reading and clearing', () => {
  it('only admins read it', async () => {
    expect((await cast.sam.client.from('client_errors').select('id').like('message', `%${TAG}%`)).data?.length).toBeGreaterThan(0);
    expect((await cast.jordan.client.from('client_errors').select('id')).data).toEqual([]);
    expect((await anonClient().from('client_errors').select('id')).data ?? []).toEqual([]);
  });

  it('only admins clear it', async () => {
    const [row] = await logged(`crew boom ${TAG}`);
    await cast.jordan.client.from('client_errors').delete().eq('id', row.id);
    expect(await logged(`crew boom ${TAG}`)).toHaveLength(1);
    await cast.sam.client.from('client_errors').delete().eq('id', row.id);
    expect(await logged(`crew boom ${TAG}`)).toHaveLength(0);
  });
});
