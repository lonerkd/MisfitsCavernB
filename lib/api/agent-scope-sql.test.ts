import { describe, expect, it } from 'vitest';
import { BEGIN_MARK, END_MARK, placeAgentScope, renderAgentScope } from './agent-scope-sql';
import { TABLE_SCOPES, type TableScope } from './table-scopes';

const map: Record<string, TableScope> = {
  project_items: { read: 'items.read', write: 'items.write', key: 'project_id', why: 'test' },
  projects: { read: 'project.read', key: 'id', why: 'test' },
  script_characters: { read: 'script.read', key: 'script', why: 'test' },
  profiles: { read: 'project.read', key: 'any', why: 'test' },
  sandboxes: { read: 'items.read', key: 'self', why: 'test' },
};
const tables = ['project_items', 'projects', 'script_characters', 'profiles', 'sandboxes', 'channels'];
const lines = () => renderAgentScope(tables, map).split('\n');

describe('the agent scope SQL', () => {
  it('opens and closes with the markers, tables in name order', () => {
    const l = lines();
    expect(l[0]).toBe(BEGIN_MARK);
    expect(l.at(-1)).toBe(END_MARK);
    const order = l.slice(1, -1).map((x) => x.match(/ON public\.(\w+)/)![1]);
    expect(order).toEqual([...order].sort());
  });

  it('gives a scoped table four restrictive policies, one per command', () => {
    const p = lines().filter((l) => l.includes('ON public.project_items '));
    expect(p).toHaveLength(4);
    expect(p.every((l) => l.includes('AS RESTRICTIVE') && l.includes('TO authenticated'))).toBe(true);
    expect(p.map((l) => l.match(/FOR (\w+)/)![1])).toEqual(['SELECT', 'INSERT', 'UPDATE', 'DELETE']);
  });

  it('gives a self-keyed table three write policies and no read rule: its own read policy narrows agents already', () => {
    const p = lines().filter((l) => l.includes('ON public.sandboxes '));
    expect(p).toHaveLength(3);
    expect(p.every((l) => l.includes('AS RESTRICTIVE') && l.includes('TO authenticated'))).toBe(true);
    expect(p.map((l) => l.match(/FOR (\w+)/)![1])).toEqual(['INSERT', 'UPDATE', 'DELETE']);
    expect(p.some((l) => l.includes('OR true'))).toBe(false);
  });

  it('checks the read scope only on reads: a read scope never passes an insert, update or delete', () => {
    const p = lines().filter((l) => l.includes('ON public.project_items '));
    expect(p[0]).toContain("agent_may(project_id, 'items.read')");
    for (const l of p.slice(1)) {
      expect(l).toContain("agent_may(project_id, 'items.write')");
      expect(l).not.toContain('items.read');
    }
  });

  it('closes writes to agents on a table with no write scope', () => {
    const p = lines().filter((l) => l.includes('ON public.projects '));
    expect(p[0]).toContain("agent_may(id, 'project.read')");
    for (const l of p.slice(1)) {
      expect(l).not.toContain('agent_may');
      expect(l).toContain('(SELECT internal.current_agent()) IS NULL');
    }
  });

  it('reads a script table’s project through its script, and a table with no project through any grant', () => {
    expect(lines().find((l) => l.includes('ON public.script_characters ') && l.includes('FOR SELECT')))
      .toContain("internal.agent_may((SELECT s.project_id FROM public.scripts s WHERE s.id = script_id), 'script.read')");
    expect(lines().find((l) => l.includes('ON public.profiles ') && l.includes('FOR SELECT')))
      .toContain("internal.agent_has_any('project.read')");
  });

  it('closes every table the map does not name, with one policy', () => {
    const p = lines().filter((l) => l.includes('ON public.channels '));
    expect(p).toEqual([
      'CREATE POLICY "agent scope" ON public.channels AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);',
    ]);
  });

  it('lets a person through every policy at the cost of one initplan', () => {
    for (const l of lines().slice(1, -1)) expect(l).toContain('(SELECT internal.current_agent()) IS NULL');
  });

  it('refuses a map table that has no RLS or is missing, and a name that is not plain', () => {
    expect(() => renderAgentScope(['projects'], map)).toThrow(/profiles, project_items, sandboxes, script_characters/);
    expect(() => renderAgentScope([...tables, 'bad"; drop'], map)).toThrow(/not a plain table name/);
  });

  it('renders the real map once every one of its tables is in the list', () => {
    const all = Object.keys(TABLE_SCOPES);
    const sql = renderAgentScope([...all, 'channels'], TABLE_SCOPES);
    const policies = Object.values(TABLE_SCOPES).reduce((n, t) => n + (t.key === 'self' ? 3 : 4), 0) + 1;
    expect(sql.split('\n').filter((l) => l.startsWith('CREATE POLICY'))).toHaveLength(policies);
    expect(sql).not.toContain('OR true');
  });

  it('refuses a generated scope on a self-keyed table (its own read policy is the rule, never a `true` gate)', () => {
    expect(() => renderAgentScope(['sandboxes'], { sandboxes: { read: 'items.read', write: 'items.write', key: 'self', why: 'test' } }))
      .toThrow(/self-keyed table cannot hold a generated scope/);
  });

  it('is the same text every time (the drift check compares it)', () => {
    expect(renderAgentScope([...tables].reverse(), map)).toBe(renderAgentScope(tables, map));
  });
});

describe('placing the block in a migration', () => {
  const file = `-- head\n${BEGIN_MARK}\nold\n${END_MARK}\n-- tail\n`;

  it('replaces what is between the markers and keeps the rest', () => {
    const out = placeAgentScope(file, `${BEGIN_MARK}\nnew\n${END_MARK}`);
    expect(out).toBe(`-- head\n${BEGIN_MARK}\nnew\n${END_MARK}\n-- tail\n`);
    expect(placeAgentScope(out, `${BEGIN_MARK}\nnew\n${END_MARK}`)).toBe(out);
  });

  it('refuses a file without the markers or with them twice', () => {
    expect(() => placeAgentScope('-- nothing', 'x')).toThrow(/no agent scope markers/);
    expect(() => placeAgentScope(file + file, 'x')).toThrow(/twice/);
  });
});
