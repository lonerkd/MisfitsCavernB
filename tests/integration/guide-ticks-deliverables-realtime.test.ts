import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast, type Client } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { subscribeListening } from './support/realtime';

// `deliverables` and `project_guide_ticks` are in the Realtime publication (20261225120000), so a tick or a deliverable made by
// one person reaches a crew member's open page, and row security still keeps both from an outsider. Sam owns the project,
// Jordan is crew, Riley is an outsider.
let cast: Cast;
let projectId: string;
let scriptId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Realtime ticks'));
  scriptId = await createScript(cast, projectId);
});
afterAll(async () => {
  await adminClient().from('projects').delete().eq('id', projectId);
  await destroyCast(cast);
});

/** Listens for inserts on one table of the project as one persona; the rows seen are collected in `seen`. */
async function listen(client: Client, name: string, table: string) {
  const seen: Array<Record<string, unknown>> = [];
  const token = (await client.auth.getSession()).data.session?.access_token;
  if (token) await client.realtime.setAuth(token);
  const channel = client.channel(name).on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table, filter: `project_id=eq.${projectId}` },
    (payload) => { seen.push(payload.new as Record<string, unknown>); },
  );
  await subscribeListening(channel, table);
  return { seen, stop: () => client.removeChannel(channel) };
}

async function heard(seen: unknown[]) {
  const until = Date.now() + 15_000;
  while (!seen.length && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
}

describe('ticks and deliverables over Realtime', () => {
  it('a tick reaches crew live and nobody outside the project', async () => {
    const jordan = await listen(cast.jordan.client, `tick-jordan-${Date.now()}`, 'project_guide_ticks');
    const riley = await listen(cast.riley.client, `tick-riley-${Date.now()}`, 'project_guide_ticks');
    expect((await cast.sam.client.from('project_guide_ticks').insert({ project_id: projectId, step_key: 'brief', ticked_by: cast.sam.id })).error).toBeNull();
    await heard(jordan.seen);
    expect(jordan.seen.map((r) => r.step_key)).toEqual(['brief']);
    await new Promise((r) => setTimeout(r, 1_500));
    expect(riley.seen).toEqual([]);
    await jordan.stop();
    await riley.stop();
  }, 30_000);

  it('a deliverable reaches crew live and nobody outside the project', async () => {
    const jordan = await listen(cast.jordan.client, `del-jordan-${Date.now()}`, 'deliverables');
    const riley = await listen(cast.riley.client, `del-riley-${Date.now()}`, 'deliverables');
    expect((await adminClient().from('deliverables').insert({ project_id: projectId, script_id: scriptId, title: '30 s spot', kind: 'spot_30' })).error).toBeNull();
    await heard(jordan.seen);
    expect(jordan.seen.map((r) => r.title)).toEqual(['30 s spot']);
    await new Promise((r) => setTimeout(r, 1_500));
    expect(riley.seen).toEqual([]);
    await jordan.stop();
    await riley.stop();
  }, 30_000);
});
