import { describe, expect, it, vi } from 'vitest';
import { ENDPOINT_SCOPES, PERSON_ONLY } from '@/lib/api/scopes';
import { ApiError } from '@/lib/api/errors';
import { callTool, CONTENT_LINE, listed, TOOLS, toolNamed, type Tool } from './tools';

const required = (name: string) => ((listed(toolNamed(name)!).inputSchema as { required?: string[] }).required ?? []).sort();

describe('the MCP tools', () => {
  it('has a tool for each built slice and none for agents, grants, share, decide, promote or the quick change', () => {
    const names = TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining([
      'cavern_whoami', 'cavern_list_projects', 'cavern_project_summary', 'cavern_list_things', 'cavern_get_thing',
      'cavern_list_links', 'cavern_provenance', 'cavern_changes_since', 'cavern_list_items', 'cavern_list_scripts',
      'cavern_script_scenes', 'cavern_read_script', 'cavern_library', 'cavern_breakdown', 'cavern_schedule_day',
      'cavern_budget', 'cavern_intake_add', 'cavern_intake_list', 'cavern_list_sandboxes', 'cavern_sandbox_open',
      'cavern_sandbox_versions', 'cavern_sandbox_stage', 'cavern_sandbox_status', 'cavern_sandbox_submit', 'cavern_sandbox_abandon', 'cavern_sandbox_rebase', 'cavern_schedule_days',
    ]));
    for (const t of TOOLS) {
      expect(PERSON_ONLY.has(t.endpoint), t.name).toBe(false);
      expect(ENDPOINT_SCOPES[t.endpoint], t.name).not.toBe('person');
      expect(t.name).not.toMatch(/agent|grant|share|decide|promote|quick|policy|member|admin/);
    }
  });

  it('ends every description with the content line', () => {
    for (const t of TOOLS) expect(t.description.endsWith(CONTENT_LINE), t.name).toBe(true);
  });

  it('asks for the same ids the routes take in their paths', () => {
    expect(required('cavern_whoami')).toEqual([]);
    expect(required('cavern_list_projects')).toEqual([]);
    expect(required('cavern_project_summary')).toEqual(['project_id']);
    expect(required('cavern_get_thing')).toEqual(['entity_id', 'project_id']);
    expect(required('cavern_provenance')).toEqual(['entity_id', 'project_id']);
    expect(required('cavern_read_script')).toEqual(['project_id', 'script_id']);
    expect(required('cavern_schedule_day')).toEqual(['day', 'project_id']);
    expect(required('cavern_intake_add')).toEqual(['items', 'project_id']);
    expect(required('cavern_sandbox_open')).toEqual(['name', 'project_id']);
    expect(required('cavern_sandbox_versions')).toEqual(['rows', 'sandbox_id']);
    expect(required('cavern_sandbox_stage')).toEqual(['changes', 'sandbox_id']);
    expect(required('cavern_sandbox_status')).toEqual(['sandbox_id']);
    expect(required('cavern_sandbox_submit')).toEqual(['sandbox_id']);
    expect(required('cavern_sandbox_abandon')).toEqual(['sandbox_id']);
    expect(required('cavern_sandbox_rebase')).toEqual(['sandbox_id']);
  });

  it('marks reads read-only and the sandbox submit neither destructive nor idempotent', () => {
    expect(toolNamed('cavern_read_script')!.annotations.readOnlyHint).toBe(true);
    expect(toolNamed('cavern_sandbox_submit')!.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false, idempotentHint: false });
    expect(toolNamed('cavern_intake_add')!.annotations.readOnlyHint).toBe(false);
  });

  const person = { kind: 'person' as const, userId: 'u1' };
  const fakeTool = (run: Tool['run']): Tool => ({ ...toolNamed('cavern_project_summary')!, metered: true, run });
  const PID = '11111111-1111-4111-8111-111111111111';

  it('turns an API error into a tool error with the API’s error body', async () => {
    const r = await callTool({} as never, person, fakeTool(async () => { throw new ApiError('forbidden', { reason: 'missing_scope', scope: 'project.read' }); }), { project_id: PID });
    expect(r.isError).toBe(true);
    expect(r.structuredContent).toMatchObject({ error: { code: 'forbidden', details: { reason: 'missing_scope' } } });
    expect(JSON.parse(r.content[0].text)).toEqual(r.structuredContent);
  });

  it('answers a wrong input as a tool error naming the field, without running the handler', async () => {
    const run = vi.fn();
    const r = await callTool({} as never, person, fakeTool(run), { project_id: 'nope' });
    expect(r.isError).toBe(true);
    expect(r.structuredContent).toMatchObject({ error: { code: 'invalid', details: { path: 'project_id' } } });
    const extra = await callTool({} as never, person, fakeTool(run), { project_id: PID, extra: 1 });
    expect(extra.structuredContent).toMatchObject({ error: { details: { reason: 'unknown_field', path: 'extra' } } });
    expect(run).not.toHaveBeenCalled();
  });

  it('reads a number sent for a text option as its text', async () => {
    const run = vi.fn(async () => ({}));
    const t: Tool = { ...toolNamed('cavern_list_things')!, metered: true, run };
    const r = await callTool({} as never, person, t, { project_id: PID, limit: 20 });
    expect(r.isError).toBe(false);
    expect(run).toHaveBeenCalledWith({}, person, { project_id: PID, limit: '20' });
  });

  it('takes one call from the meter for a read whose handler does not, before it runs', async () => {
    const rpc = vi.fn(async () => ({ data: { allowed: false, reason: 'minute', retry_after: 30 }, error: null }));
    const run = vi.fn();
    const r = await callTool({ rpc } as never, person, { ...toolNamed('cavern_project_summary')!, run }, { project_id: PID });
    expect(rpc).toHaveBeenCalledWith('api_take', { p_project: PID, p_calls: 1, p_bytes: 0, p_writes: 0 });
    expect(r.structuredContent).toMatchObject({ error: { code: 'rate_limited', retry_after: 30 } });
    expect(run).not.toHaveBeenCalled();
  });

  it('returns the handler’s answer as text and structured content, and reports its size with the project', async () => {
    const bytes = vi.fn();
    const r = await callTool({} as never, person, fakeTool(async () => ({ id: PID })), { project_id: PID }, bytes);
    expect(r).toMatchObject({ isError: false, structuredContent: { id: PID } });
    expect(bytes).toHaveBeenCalledWith(PID, Buffer.byteLength(r.content[0].text));
  });
});

describe('the connect line', () => {
  it('is Claude Code’s own command for this server, with the token in its header', async () => {
    const { connectLine } = await import('@/lib/agents/client');
    expect(connectLine('https://misfitscavern.com', 'cav_x')).toBe('claude mcp add --transport http cavern https://misfitscavern.com/api/mcp --header "Authorization: Bearer cav_x"');
  });
});

describe('what an agent may change', () => {
  it('asks only for the project', () => {
    expect(((listed(toolNamed('cavern_what_can_i_change')!).inputSchema as { required?: string[] }).required ?? [])).toEqual(['project_id']);
  });
});
