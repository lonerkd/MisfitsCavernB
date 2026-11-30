// Every table, every policy, held against the access map (plan §7). No database: it reads supabase/schema.fingerprint, which
// `npm run db:drift -- --update` writes from the migrations, so a migration that leaves a table without a rule, brings back a
// view-only write, or names an unknown capability fails here in plain `npm run test`.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPABILITY_KEYS, TABLE_ACCESS, TIER_CAPABILITIES, type Op } from './access-map';

const fingerprint = readFileSync(path.resolve(__dirname, '../../supabase/schema.fingerprint'), 'utf8').split('\n');

interface Policy { table: string; name: string; restrictive: boolean; cmd: string; roles: string; text: string }

const policies: Policy[] = fingerprint.flatMap((line) => {
  const m = /^policy (public|storage)\.(\w+) "([^"]+)" (PERMISSIVE|RESTRICTIVE) (\w+) to (\S+) (.*)$/.exec(line);
  return m ? [{ table: `${m[1] === 'storage' ? 'storage.' : ''}${m[2]}`, name: m[3], restrictive: m[4] === 'RESTRICTIVE', cmd: m[5], roles: m[6], text: m[7] }] : [];
});
const rlsTables = fingerprint.flatMap((line) => /^rls (\w+) enabled=true/.exec(line)?.[1] ?? []);
const projectTables = new Set(fingerprint.flatMap((line) => /^column (\w+)\.project_id /.exec(line)?.[1] ?? []));

const CMD: Record<Op, string> = { read: 'SELECT', insert: 'INSERT', update: 'UPDATE', delete: 'DELETE' };
const forOp = (table: string, op: Op) => policies.filter((p) => p.table === table && !p.restrictive && (p.cmd === CMD[op] || p.cmd === 'ALL'));
/** What makes a write policy more than "anyone who can open the project". */
const NARROWING = /has_capability|auth\.uid\(\)|is_project_creator|creator_id|caller_is_admin|can_write_script|can_edit_board|record_capability|can_manage_channel|can_post_channel|takes_credit_requests/;

describe('the access map covers the schema', () => {
  it('names every table with row-level security, and only those', () => {
    expect(rlsTables.length).toBeGreaterThan(100);
    expect(rlsTables.filter((t) => !TABLE_ACCESS[t]).sort()).toEqual([]);
    expect(Object.keys(TABLE_ACCESS).filter((t) => !rlsTables.includes(t)).sort()).toEqual([]);
  });

  it('never asks the retired helpers', () => {
    expect(fingerprint.filter((l) => /can_shape_project|is_project_member/.test(l))).toEqual([]);
  });

  it('lets no project table be written by membership alone (the view-only hole)', () => {
    const open = policies.filter((p) => !p.table.startsWith('storage.') && projectTables.has(p.table) && p.cmd !== 'SELECT' && !NARROWING.test(p.text));
    expect(open.map((p) => `${p.table}: ${p.name}`)).toEqual([]);
  });

  it('lets no storage upload or removal through on membership alone', () => {
    const open = policies.filter((p) => p.table === 'storage.objects' && p.cmd !== 'SELECT' && /can_access_project/.test(p.text) && !NARROWING.test(p.text));
    expect(open.map((p) => p.name)).toEqual([]);
  });

  it('names only capabilities that exist', () => {
    const named = new Set(policies.flatMap((p) => [...p.text.matchAll(/has_capability\([^,]+, '([a-z]+\.[a-z]+)'/g)].map((m) => m[1])));
    expect([...named].filter((k) => !(CAPABILITY_KEYS as ReadonlyArray<string>).includes(k))).toEqual([]);
  });

  it('asks, for each table and operation, the capability the map says', () => {
    const missing: string[] = [];
    for (const [table, access] of Object.entries(TABLE_ACCESS)) {
      for (const op of ['read', 'insert', 'update', 'delete'] as Op[]) {
        const text = forOp(table, op).map((p) => p.text).join(' ');
        for (const rule of access[op]) {
          if (rule.startsWith('cap:') && !text.includes(`'${rule.slice(4)}'`)) missing.push(`${table} ${op} ${rule}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('has no policy for an operation the map says nobody does directly', () => {
    const extra: string[] = [];
    for (const [table, access] of Object.entries(TABLE_ACCESS)) {
      for (const op of ['insert', 'update', 'delete'] as Op[]) {
        const direct = access[op].every((r) => r === 'none' || r === 'rpc' || r === 'service');
        if (direct && forOp(table, op).length) extra.push(`${table} ${op}`);
      }
    }
    expect(extra).toEqual([]);
  });

  it('shows signed-out visitors only the tables marked public', () => {
    const anonRead = policies.filter((p) => !p.table.startsWith('storage.') && (p.cmd === 'SELECT' || p.cmd === 'ALL') && /(^|,)(anon|public)(,|$)/.test(p.roles));
    expect(anonRead.filter((p) => !TABLE_ACCESS[p.table]?.anon).map((p) => `${p.table}: ${p.name}`)).toEqual([]);
  });

  it('keeps the access levels in step with the database seed', () => {
    const migration = readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261130100000_perm_catalogue.sql'), 'utf8');
    for (const [tier, caps] of Object.entries(TIER_CAPABILITIES)) {
      for (const c of caps) expect(migration).toContain(`('${tier}', '${c}')`);
    }
    for (const k of CAPABILITY_KEYS) expect(migration).toContain(`('${k}',`);
  });
});

describe('the interface asks what the database asks', () => {
  it('names a write capability (or none) for every Production view', async () => {
    const { PRODUCTION_VIEWS } = await import('@/lib/os/progress');
    const { PRODUCTION_VIEW_WRITE } = await import('./access-map');
    expect(PRODUCTION_VIEWS.filter((v) => !(v in PRODUCTION_VIEW_WRITE))).toEqual([]);
  });

  it('knows each department-record kind by the same capability as production_record_kinds', async () => {
    const { RECORD_KIND_WRITE } = await import('./access-map');
    const migration = readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261130100000_perm_catalogue.sql'), 'utf8');
    const rows = [...migration.matchAll(/\('(\w+)',\s+'([a-z]+\.[a-z]+)', (?:'[a-z]+\.[a-z]+'|NULL)\)/g)].map((m) => [m[1], m[2]]);
    expect(rows.length).toBe(23);
    expect(Object.fromEntries(rows)).toEqual(RECORD_KIND_WRITE);
  });
});
