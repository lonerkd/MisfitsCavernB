import { describe, it, expect } from 'vitest';
import { searchAuditLogsPage, AUDIT_PRESETS, containsPattern } from './export';

type Call = [string, ...unknown[]];

/** A chainable stand-in for the Supabase client that records each builder call and resolves to canned rows. */
function fakeClient(rows: unknown[], count: number, people: { id: string }[] = []) {
  const calls: Call[] = [];
  const builder = (table: string) => {
    const b: Record<string, unknown> = {};
    const chain = (name: string) => (...args: unknown[]) => { calls.push([`${table}.${name}`, ...args]); return b; };
    for (const m of ['select', 'eq', 'in', 'or', 'order', 'ilike', 'limit']) b[m] = chain(m);
    b.range = (...args: unknown[]) => { calls.push([`${table}.range`, ...args]); return Promise.resolve({ data: rows, error: null, count }); };
    b.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: people, error: null }).then(res);
    return b;
  };
  return { client: { from: builder } as never, calls };
}

describe('searchAuditLogsPage (A1)', () => {
  it('runs the search in the query over the whole log, with the username resolved to ids, and pages from the offset', async () => {
    const row = { id: '1', user_id: 'u1', action: 'user_login', resource_type: 'user', resource_id: 'x', details: {}, created_at: '2026-12-01T00:00:00Z', profiles: { username: 'sam' } };
    const { client, calls } = fakeClient([row], 137, [{ id: 'u1' }]);
    const out = await searchAuditLogsPage(client, { search: 'sam' }, 50, 50);
    expect(out.count).toBe(137);
    expect(out.logs[0]).toMatchObject({ id: '1', username: 'sam' });
    const or = calls.find((c) => c[0] === 'audit_logs.or')?.[1] as string;
    expect(or).toContain('action.ilike');
    expect(or).toContain('resource_id.ilike');
    expect(or).toContain('user_id.in.(u1)');
    expect(calls.find((c) => c[0] === 'audit_logs.range')?.slice(1)).toEqual([50, 99]);
  });

  it('applies a saved filter as an action list and no search clause when the box is empty', async () => {
    const { client, calls } = fakeClient([], 0);
    await searchAuditLogsPage(client, { actions: AUDIT_PRESETS.find((p) => p.id === 'suspensions')!.actions }, 0, 50);
    expect(calls.find((c) => c[0] === 'audit_logs.in')?.[2]).toEqual(['admin_suspend_user', 'admin_unsuspend_user']);
    expect(calls.some((c) => c[0] === 'audit_logs.or')).toBe(false);
  });

  it('escapes LIKE wildcards in the search', () => {
    expect(containsPattern('50%_off')).toBe('%50\\%\\_off%');
  });
});
