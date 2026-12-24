import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Most tables carry the platform's default grants, so row level security is the only wall (BACKLOG 3.65, the grant review).
// These judge the schema snapshot: a new way to write without signing in, or a granted table with no RLS, is a failing diff.
const snapshot = readFileSync('supabase/schema.fingerprint', 'utf8').split('\n');

const POLICY = /^policy (\S+) "(.*?)" \w+ (\w+) to (\S+) using (.*) check (.*)$/;
const GATE = /internal\.(can_access_project|can_access_script|is_project_creator)\(/;

/** Write policies a signed-out caller is subject to: their roles include `public` or `anon`. */
function signedOutWrites(lines: string[]) {
  return lines.filter((l) => l.startsWith('policy ')).flatMap((l) => {
    const m = POLICY.exec(l);
    if (!m) return [{ id: `unreadable: ${l}`, gated: false }];
    const [, table, name, command, roles, using, check] = m;
    if (command === 'SELECT' || !roles.split(',').some((r) => r === 'public' || r === 'anon')) return [];
    const predicates = [using, check].filter((p) => p !== '-');
    return [{ id: `${table} ${name}`, gated: predicates.length > 0 && predicates.every((p) => GATE.test(p) && !/\bOR\b/i.test(p)) }];
  });
}

/** Tables and views a role holds a write grant on that have neither RLS nor, for a view, the caller's rights. */
function unguarded(lines: string[]) {
  const guarded = new Set(lines.flatMap((l) => {
    const rls = /^rls (\S+) enabled=true/.exec(l);
    const view = /^view-options (\S+) \{.*security_invoker=true/.exec(l);
    return rls ? [rls[1]] : view ? [view[1]] : [];
  }));
  const written = lines.flatMap((l) => {
    const m = /^grant (table|column) (\S+) \S+ (\S+)$/.exec(l);
    if (!m || !/INSERT|UPDATE|DELETE|TRUNCATE/.test(m[3])) return [];
    return [m[1] === 'column' ? m[2].slice(0, m[2].lastIndexOf('.')) : m[2]];
  });
  return [...new Set(written)].filter((t) => !guarded.has(t));
}

describe('the signed-out write surface', () => {
  const writes = signedOutWrites(snapshot);

  it('is these policies and no others', () => {
    expect(writes.map((w) => w.id).sort()).toEqual([
      'public.change_reviews change_reviews_delete',
      'public.change_reviews change_reviews_insert',
      'public.change_reviews change_reviews_update',
      'public.script_revisions Script members can manage revisions',
      'public.story_interviews story_interviews_insert',
      'public.story_interviews story_interviews_update',
      'public.worlds worlds_insert',
      'public.worlds worlds_update',
    ]);
  });

  it('gates every one of them on membership, which a signed-out caller never has', () => {
    expect(writes.filter((w) => !w.gated)).toEqual([]);
  });

  it('leaves no writable table without row level security', () => {
    expect(unguarded(snapshot)).toEqual([]);
  });

  it('would notice an open policy, a widened one and a table with RLS off', () => {
    const open = signedOutWrites(['policy public.t "open" PERMISSIVE INSERT to anon using - check true']);
    const widened = signedOutWrites(['policy public.t "wide" PERMISSIVE UPDATE to public using (internal.can_access_project(id) OR true) check -']);
    expect([...open, ...widened].map((w) => w.gated)).toEqual([false, false]);
    expect(unguarded(['rls t enabled=false forced=false', 'grant table t anon INSERT,SELECT'])).toEqual(['t']);
    expect(unguarded(['grant column u.name authenticated UPDATE'])).toEqual(['u']);
  });
});
