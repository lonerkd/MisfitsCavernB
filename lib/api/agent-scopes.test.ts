import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGENT_DEFAULT_POLICY, policyOf, SCOPE_INFO, scopeLabel, scopeList } from './agent-scopes';
import { AGENT_SCOPES } from './table-scopes';

const migration = readdirSync('supabase/migrations').map((f) => join('supabase/migrations', f))
  .find((f) => readFileSync(f, 'utf8').includes('INSERT INTO internal.api_scopes'))!;
const sql = readFileSync(migration, 'utf8');

describe('the scope label mirror', () => {
  it('matches the rows of internal.api_scopes exactly: scope, capability, shapers only and label', () => {
    const start = sql.indexOf('INSERT INTO internal.api_scopes');
    const insert = sql.slice(start, sql.indexOf(';\n', start));
    const rows = [...insert.matchAll(/\('([a-z]+\.(?:read|write))',\s*(NULL|'[a-z.]+'),\s*(true|false),\s*'((?:[^']|'')*)'\)/g)]
      .map((m) => [m[1], { capability: m[2] === 'NULL' ? null : m[2].slice(1, -1), shaper_only: m[3] === 'true', label: m[4].replace(/''/g, "'") }] as const);
    expect(rows).toHaveLength(AGENT_SCOPES.length);
    expect(Object.fromEntries(rows)).toEqual(SCOPE_INFO);
  });

  it('lists every scope in order, and an unknown scope reads as itself', () => {
    expect(scopeList().map((s) => s.scope)).toEqual([...AGENT_SCOPES]);
    expect(scopeLabel('items.read')).toBe('Read things and links');
    expect(scopeLabel('nope.read')).toBe('nope.read');
  });
});

describe('a project\'s agent policy', () => {
  it('has the database\'s default', () => {
    expect(sql).toMatch(new RegExp(`agent_default_policy\\(\\) RETURNS text[^$]*\\$\\$\\s*select '${AGENT_DEFAULT_POLICY}'`));
  });

  it('reads as internal.agent_policy does: default when absent, the value when known, off for anything else', () => {
    expect(policyOf({})).toEqual({ policy: 'members', is_default: true });
    expect(policyOf(null)).toEqual({ policy: 'members', is_default: true });
    expect(policyOf({ agents: null })).toEqual({ policy: 'members', is_default: true });
    expect(policyOf({ agents: 'owner' })).toEqual({ policy: 'owner', is_default: false });
    expect(policyOf({ agents: 'off' })).toEqual({ policy: 'off', is_default: false });
    expect(policyOf({ agents: 'Off' })).toEqual({ policy: 'off', is_default: false });
    expect(policyOf({ agents: 1 })).toEqual({ policy: 'off', is_default: false });
  });
});
