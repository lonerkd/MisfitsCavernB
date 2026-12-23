import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { byKind, MAPPED_KINDS } from './record-departments';

describe('record departments', () => {
  it('groups and sorts departments by record type', () => {
    expect(byKind([{ kind: 'gear', department: 'Sound' }, { kind: 'gear', department: 'Camera' }, { kind: '*', department: 'Production' }]))
      .toEqual(new Map([['gear', ['Camera', 'Sound']], ['*', ['Production']]]));
  });
  it('names every kind the database map was seeded with', () => {
    const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20261205000600_records_by_department.sql'), 'utf8');
    const seeded = sql.slice(sql.indexOf('INSERT INTO public.production_record_departments'), sql.indexOf('-- May the caller'));
    const kinds = [...seeded.matchAll(/\('([^']+)', '/g)].map((m) => m[1]);
    expect(kinds.length).toBeGreaterThan(20);
    const named = MAPPED_KINDS.map((k) => k.kind);
    for (const k of kinds) expect(named, k).toContain(k);
  });
});
