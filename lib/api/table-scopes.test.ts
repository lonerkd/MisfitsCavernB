import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGENT_SCOPES, TABLE_SCOPES, tableScope, type TableScope } from './table-scopes';
import { ENDPOINT_SCOPES } from './scopes';

// Each public table's columns, read from the generated types (the same file the app compiles against).
function publicTableColumns(): Map<string, string[]> {
  const src = readFileSync('lib/supabase/database.types.ts', 'utf8');
  const pub = src.slice(src.indexOf('public: {'));
  const tables = pub.slice(pub.indexOf('Tables: {'), pub.indexOf('Views: {'));
  const out = new Map<string, string[]>();
  for (const m of tables.matchAll(/\n {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/g)) {
    out.set(m[1], [...('\n' + m[2]).matchAll(/\n {10}(\w+):/g)].map((c) => c[1]));
  }
  return out;
}

// Every table an API handler reads (`.from('<table>')` in lib/api, tests left out).
function tablesTheApiReads(): Set<string> {
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
        for (const m of readFileSync(p, 'utf8').matchAll(/\.from\('([a-z_]+)'\)/g)) found.add(m[1]);
      }
    }
  };
  walk('lib/api');
  return found;
}

const entries = Object.entries(TABLE_SCOPES) as Array<[string, TableScope]>;

describe('the agent scope map', () => {
  const columns = publicTableColumns();

  it('names only tables that exist', () => {
    expect(entries.map(([t]) => t).filter((t) => !columns.has(t))).toEqual([]);
  });

  it('reads each row’s project the way its columns allow', () => {
    const wrong = entries.filter(([t, s]) => {
      const c = columns.get(t) ?? [];
      if (s.key === 'project_id') return !c.includes('project_id');
      if (s.key === 'id') return t !== 'projects';
      if (s.key === 'self') return !t.startsWith('sandbox'); // only the sandbox tables, whose read policy narrows an agent
      if (s.key === 'script') return c.includes('project_id') || !c.includes('script_id');
      return c.includes('project_id'); // 'any': a table with a project column must use it
    });
    expect(wrong.map(([t]) => t)).toEqual([]);
  });

  it('uses only scopes an agent can hold, a read scope to read and a write scope of the same area to write', () => {
    for (const [t, s] of entries) {
      expect(AGENT_SCOPES, t).toContain(s.read);
      expect(s.read.endsWith('.read'), t).toBe(true);
      if (s.write) {
        expect(AGENT_SCOPES, t).toContain(s.write);
        expect(s.write, t).toBe(s.read.replace(/\.read$/, '.write'));
      }
    }
  });

  it('covers every table the API handlers read', () => {
    // agents and agent_grants are read only by the person-only agent routes (lib/api/handlers/agents.ts), which refuse
    // an agent before any read; they stay closed to agents (below).
    const personOnly = new Set(['agents', 'agent_grants']);
    expect([...tablesTheApiReads()].filter((t) => !tableScope(t) && !personOnly.has(t)).sort()).toEqual([]);
  });

  it('gives every endpoint scope a row an agent can hold (me, projects.list and the person-only agent routes need none)', () => {
    const named = new Set<string>(Object.values(ENDPOINT_SCOPES));
    named.delete('me');
    named.delete('projects.list');
    named.delete('person');
    expect([...named].filter((s) => !(AGENT_SCOPES as readonly string[]).includes(s)).sort()).toEqual([]);
  });

  it('never lets an agent write a script directly (edits are proposals, D4) or the change log', () => {
    expect(tableScope('scripts')?.write).toBeUndefined();
    expect(tableScope('project_events')?.write).toBeUndefined();
    expect(tableScope('profiles')?.write).toBeUndefined();
  });

  it('leaves out what no endpoint needs', () => {
    for (const t of ['channels', 'messages', 'agents', 'agent_grants', 'notes', 'brain_decisions', 'project_documents_signatures']) {
      expect(tableScope(t), t).toBeNull();
    }
  });

  // Live once the agents migration (its INSERT INTO internal.api_scopes) is on main.
  const agentsMigration = readdirSync('supabase/migrations')
    .map((f) => join('supabase/migrations', f))
    .find((f) => readFileSync(f, 'utf8').includes('INSERT INTO internal.api_scopes'));
  it.skipIf(!agentsMigration)('matches the scopes the agents migration inserts', () => {
    const sql = readFileSync(agentsMigration!, 'utf8');
    const insert = sql.slice(sql.indexOf('INSERT INTO internal.api_scopes'), sql.indexOf(';', sql.indexOf('INSERT INTO internal.api_scopes')));
    const inDb = [...insert.matchAll(/\('([a-z]+\.(?:read|write))'/g)].map((m) => m[1]).sort();
    expect(inDb).toEqual([...AGENT_SCOPES].sort());
  });
});
