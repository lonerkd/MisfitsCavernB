import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { intakeKey } from '@/lib/intake/keys';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The Sparks gate (build pack slice 4, P4a): an intake insert that names no source is Capture's from here on, and
// public.intake_gate records the moment, so the Sparks list can leave Capture's older rows out without any stored row
// being relabelled. The gate is one row that any signed-in person reads and nobody writes.
let cast: Cast;
let projectId: string;
let db: pg.Client;

const uniq = (s: string) => `${s} ${Date.now()} ${Math.random()}`;
const rowFor = async (userId: string, raw: string) => {
  const k = (await intakeKey(raw))!;
  return { project_id: projectId, user_id: userId, key: k.key, raw: k.raw, flags: k.flags };
};

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Sparks gate'));
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('the source default', () => {
  it('reads capture for an insert that names no source', async () => {
    const r = await cast.sam.client.from('intake_items').insert(await rowFor(cast.sam.id, uniq('a note'))).select('source, state').single();
    expect(r.error).toBeNull();
    expect(r.data).toEqual({ source: 'capture', state: 'kept' });
  });

  it('keeps the source an insert names', async () => {
    const r = await cast.sam.client.from('intake_items')
      .insert({ ...(await rowFor(cast.sam.id, uniq('a pasted note'))), source: 'paste' }).select('source').single();
    expect(r.error).toBeNull();
    expect(r.data?.source).toBe('paste');
  });

  it('still takes the exact columns Capture sends', async () => {
    // lib/supabase/intake.ts row(): project_id, user_id, key, raw, flags; nothing else.
    const r = await cast.jordan.client.from('intake_items')
      .insert(await rowFor(cast.jordan.id, `https://example.com/${Date.now()}`)).select('source, state').single();
    expect(r.error).toBeNull();
    expect(r.data).toEqual({ source: 'capture', state: 'kept' });
  });
});

describe('the gate', () => {
  it('has exactly one row', async () => {
    const r = await db.query('select count(*)::int as n, bool_and(id) as id from public.intake_gate');
    expect(r.rows[0]).toEqual({ n: 1, id: true });
  });

  it('is readable by a signed-in person and not by anyone signed out', async () => {
    const mine = await cast.riley.client.from('intake_gate').select('legacy_before');
    expect(mine.error).toBeNull();
    expect(mine.data).toHaveLength(1);
    expect(Number.isNaN(Date.parse(mine.data![0].legacy_before))).toBe(false);
    const out = await anonClient().from('intake_gate').select('legacy_before');
    expect(out.data ?? []).toHaveLength(0);
  });

  it('is written by nobody, the service role included', async () => {
    const sam = cast.sam.client;
    const ins = await sam.from('intake_gate').insert({ id: true, legacy_before: new Date().toISOString() });
    expect(ins.error).not.toBeNull();
    const upd = await sam.from('intake_gate').update({ legacy_before: new Date().toISOString() }).eq('id', true).select();
    expect(upd.error !== null || (upd.data ?? []).length === 0).toBe(true);
    const del = await sam.from('intake_gate').delete().eq('id', true).select();
    expect(del.error !== null || (del.data ?? []).length === 0).toBe(true);
    const admin = await adminClient().from('intake_gate').update({ legacy_before: new Date().toISOString() }).eq('id', true).select();
    expect(admin.error).not.toBeNull();
    const after = await db.query('select count(*)::int as n from public.intake_gate');
    expect(after.rows[0].n).toBe(1);
  });
});

describe('the migration', () => {
  it('rewrites no intake row and touches no event', () => {
    const sql = readFileSync('supabase/migrations/20261227010000_intake_sparks_gate.sql', 'utf8')
      .split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n');
    expect(sql).not.toMatch(/\b(update|delete\s+from|truncate)\s+public\.(intake_items|project_events)\b/i);
  });
});
