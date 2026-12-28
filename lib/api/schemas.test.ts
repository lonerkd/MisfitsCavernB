import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import {
  AGENT_UNGRANT_REASONS, AgentUngrantQuery, EventsQuery, IntakeListQuery, parseAgentCreate, parseAgentGrant, parseAgentPolicy, parseId,
  parseIntakeBody, parseIntakePatch, parseIntakePromote, parseQuery,
} from './schemas';

const fail = (fn: () => unknown) => { try { fn(); } catch (e) { return e as ApiError; } throw new Error('did not throw'); };

describe('query schemas', () => {
  it('accepts the events query', () => {
    expect(parseQuery(EventsQuery, new URLSearchParams('before=12&limit=50'))).toEqual({ before: '12', limit: '50' });
  });

  it('refuses an unknown field and names it', () => {
    const e = fail(() => parseQuery(EventsQuery, new URLSearchParams('since=1')));
    expect(e.status).toBe(400);
    expect(e.details).toMatchObject({ reason: 'unknown_field' });
  });

  it('refuses a repeated field', () => {
    expect(fail(() => parseQuery(EventsQuery, new URLSearchParams('limit=1&limit=2'))).details).toEqual({ reason: 'repeated_field', path: 'limit' });
  });

  it('names a bad value by its own reason', () => {
    expect(fail(() => parseQuery(EventsQuery, new URLSearchParams('limit=ten'), { limit: 'bad_limit' })).details).toEqual({ reason: 'bad_limit', path: 'limit' });
  });

  it('a project id must be a uuid', () => {
    expect(parseId('AAAAAAAA-0000-4000-8000-000000000000')).toBe('aaaaaaaa-0000-4000-8000-000000000000');
    expect(fail(() => parseId('x')).details).toEqual({ reason: 'bad_id', path: 'id' });
  });
});

describe('the intake body', () => {
  it('reads items and an allowed source', () => {
    expect(parseIntakeBody('{"items":["a","b"],"source":"share"}')).toEqual({ items: ['a', 'b'], source: 'share' });
    expect(parseIntakeBody('{"items":["a"]}')).toEqual({ items: ['a'] });
  });

  it('never takes api or mcp as a source from a body', () => {
    for (const source of ['api', 'mcp', 'other']) {
      expect(fail(() => parseIntakeBody(JSON.stringify({ items: ['a'], source }))).details).toEqual({ reason: 'bad_source', path: 'source' });
    }
  });

  it('names what is wrong', () => {
    expect(fail(() => parseIntakeBody('not json')).details).toEqual({ reason: 'not_json' });
    expect(fail(() => parseIntakeBody('{"items":[]}')).details).toEqual({ reason: 'items_empty', path: 'items' });
    expect(fail(() => parseIntakeBody('{"items":["a",2]}')).details).toEqual({ reason: 'item_not_string', path: 'items.1' });
    expect(fail(() => parseIntakeBody('{"items":["a"],"tags":["x"]}')).details).toMatchObject({ reason: 'unknown_field', path: 'tags' });
    expect(fail(() => parseIntakeBody('{}')).details).toMatchObject({ path: 'items' });
  });

  it('more than fifty items is a 413 that says how many came', () => {
    const e = fail(() => parseIntakeBody(JSON.stringify({ items: Array.from({ length: 51 }, (_, i) => `n${i}`) })));
    expect(e.status).toBe(413);
    expect(e.details).toEqual({ reason: 'items', max: 50, got: 51 });
  });
});

describe('the intake list view and the state body', () => {
  const details = (f: () => unknown) => { try { f(); } catch (e) { return (e as ApiError).details; } throw new Error('expected a refusal'); };

  it('takes view=sparks and view=all, and names an unknown view', () => {
    expect(parseQuery(IntakeListQuery, new URLSearchParams('view=sparks&state=kept')).view).toBe('sparks');
    expect(parseQuery(IntakeListQuery, new URLSearchParams('view=all')).view).toBe('all');
    expect(details(() => parseQuery(IntakeListQuery, new URLSearchParams('view=mine')))).toMatchObject({ path: 'view' });
  });

  it('takes kept and dismissed only', () => {
    expect(parseIntakePatch('{"state":"kept"}')).toEqual({ state: 'kept' });
    expect(parseIntakePatch('{"state":"dismissed"}')).toEqual({ state: 'dismissed' });
    expect(details(() => parseIntakePatch('{"state":"promoted"}'))).toEqual({ reason: 'bad_state', path: 'state' });
    expect(details(() => parseIntakePatch('{}'))).toEqual({ reason: 'bad_state', path: 'state' });
  });

  it('names an unknown field and a body that is not JSON', () => {
    expect(details(() => parseIntakePatch('{"state":"kept","why":"x"}'))).toEqual({ reason: 'unknown_field', path: 'why' });
    expect(details(() => parseIntakePatch('nope'))).toEqual({ reason: 'not_json' });
  });
});

describe('parseIntakePromote', () => {
  it('takes the three kinds and folds a label', () => {
    expect(parseIntakePromote('{"as":"spark"}')).toEqual({ as: 'spark' });
    expect(parseIntakePromote('{"as":"note","label":"  two   words "}')).toEqual({ as: 'note', label: 'two words' });
  });
  it('names what is wrong', () => {
    const reason = (t: string) => fail(() => parseIntakePromote(t)).details.reason;
    expect(reason('nope')).toBe('not_json');
    expect(reason('{"as":"scene"}')).toBe('bad_as');
    expect(reason('{}')).toBe('bad_as');
    expect(reason('{"as":"spark","x":1}')).toBe('unknown_field');
    expect(reason('{"as":"spark","label":"   "}')).toBe('bad_label');
    expect(reason(`{"as":"spark","label":"${'a'.repeat(201)}"}`)).toBe('bad_label');
    expect(reason(`{"as":"spark","label":"${'a'.repeat(5000)}"}`)).toBe('body');
  });
});

describe('the agent bodies', () => {
  it('a new agent: a name of 1 to 60 characters, mcp or api, 1 to 90 days, 30 by default', () => {
    expect(parseAgentCreate('{"name":"  Notes bot ","kind":"mcp"}')).toEqual({ name: 'Notes bot', kind: 'mcp', days: 30 });
    expect(parseAgentCreate('{"name":"x","kind":"api","days":90}').days).toBe(90);
    expect(parseAgentCreate(JSON.stringify({ name: 'n'.repeat(60), kind: 'api' })).name).toHaveLength(60);
    expect(fail(() => parseAgentCreate('{"name":"   ","kind":"mcp"}')).details).toEqual({ reason: 'bad_name', path: 'name' });
    expect(fail(() => parseAgentCreate(JSON.stringify({ name: 'n'.repeat(61), kind: 'mcp' }))).details).toEqual({ reason: 'bad_name', path: 'name' });
    expect(fail(() => parseAgentCreate('{"name":"x","kind":"in_app"}')).details).toEqual({ reason: 'bad_kind', path: 'kind' });
    for (const days of [0, 91, 1.5, '30']) {
      expect(fail(() => parseAgentCreate(JSON.stringify({ name: 'x', kind: 'mcp', days }))).details).toEqual({ reason: 'bad_days', path: 'days' });
    }
    expect(fail(() => parseAgentCreate('{"name":"x","kind":"mcp","token":"cav_x"}')).details).toEqual({ reason: 'unknown_field', path: 'token' });
    expect(fail(() => parseAgentCreate('nope')).details).toEqual({ reason: 'not_json' });
  });

  it('a grant: a project id, a scope and an optional review or direct', () => {
    const pid = 'AAAAAAAA-0000-4000-8000-000000000000';
    expect(parseAgentGrant(JSON.stringify({ project_id: pid, scope: 'items.read' }))).toEqual({ project_id: pid.toLowerCase(), scope: 'items.read' });
    expect(fail(() => parseAgentGrant(JSON.stringify({ project_id: 'x', scope: 'items.read' }))).details).toEqual({ reason: 'bad_id', path: 'project_id' });
    expect(fail(() => parseAgentGrant(JSON.stringify({ project_id: pid, scope: 'ITEMS' }))).details).toEqual({ reason: 'unknown_scope', path: 'scope' });
    expect(fail(() => parseAgentGrant(JSON.stringify({ project_id: pid, scope: 'items.read', apply_mode: 'auto' }))).details).toEqual({ reason: 'bad_apply_mode', path: 'apply_mode' });
  });

  it('the policy is one of three words, nothing else', () => {
    for (const policy of ['members', 'owner', 'off']) expect(parseAgentPolicy(JSON.stringify({ policy }))).toEqual({ policy });
    for (const policy of ['Off', 'on', '', null, 1]) {
      const e = fail(() => parseAgentPolicy(JSON.stringify({ policy })));
      expect([e.status, e.details.reason]).toEqual([400, 'bad_policy']);
    }
  });

  it('an ungrant names a project and a scope', () => {
    const pid = 'aaaaaaaa-0000-4000-8000-000000000000';
    expect(parseQuery(AgentUngrantQuery, new URLSearchParams(`project=${pid}&scope=items.read`), AGENT_UNGRANT_REASONS)).toEqual({ project: pid, scope: 'items.read' });
    expect(fail(() => parseQuery(AgentUngrantQuery, new URLSearchParams('scope=items.read'), AGENT_UNGRANT_REASONS)).details).toEqual({ reason: 'bad_id', path: 'project' });
  });
});
