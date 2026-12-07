import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast, type Client } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// The script reader follows the character bible and the casting shortlist live: `script_characters` and `casting_candidates`
// are in the Realtime publication (20261207000300), so a new character or candidate reaches a crew member's open script,
// and RLS still keeps it from an outsider.
let cast: Cast;
let projectId: string;
let scriptId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Realtime bible and casting'));
  scriptId = await createScript(cast, projectId);
});
afterAll(async () => {
  await adminClient().from('projects').delete().eq('id', projectId);
  await destroyCast(cast);
});

/** Listens for inserts into one table as one persona; collects the label column of each. */
async function listen(client: Client, name: string, table: string, filter: string, column: string) {
  const seen: string[] = [];
  const token = (await client.auth.getSession()).data.session?.access_token;
  if (token) await client.realtime.setAuth(token);
  const channel = client.channel(name).on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table, filter },
    (payload) => { seen.push((payload.new as Record<string, string>)[column]); },
  );
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('realtime did not subscribe')), 10_000);
    channel.subscribe((status) => { if (status === 'SUBSCRIBED') { clearTimeout(t); resolve(); } });
  });
  return { seen, stop: () => client.removeChannel(channel) };
}

async function heardBy(jordan: { seen: string[] }, riley: { seen: string[] }, label: string) {
  const until = Date.now() + 15_000;
  while (!jordan.seen.includes(label) && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
  expect(jordan.seen).toContain(label);
  await new Promise((r) => setTimeout(r, 1_500));
  expect(riley.seen).toEqual([]);
}

describe('the character bible and the casting shortlist over Realtime', () => {
  it('a new character reaches crew live and nobody outside the project', async () => {
    const filter = `script_id=eq.${scriptId}`;
    const jordan = await listen(cast.jordan.client, `bible-jordan-${Date.now()}`, 'script_characters', filter, 'name');
    const riley = await listen(cast.riley.client, `bible-riley-${Date.now()}`, 'script_characters', filter, 'name');
    await new Promise((r) => setTimeout(r, 500));
    expect((await adminClient().from('script_characters').insert({ script_id: scriptId, name: 'ROSA' })).error).toBeNull();
    await heardBy(jordan, riley, 'ROSA');
    await jordan.stop();
    await riley.stop();
  }, 30_000);

  it('a new candidate reaches crew live and nobody outside the project', async () => {
    const filter = `project_id=eq.${projectId}`;
    const jordan = await listen(cast.jordan.client, `cand-jordan-${Date.now()}`, 'casting_candidates', filter, 'name');
    const riley = await listen(cast.riley.client, `cand-riley-${Date.now()}`, 'casting_candidates', filter, 'name');
    await new Promise((r) => setTimeout(r, 500));
    expect((await adminClient().from('casting_candidates').insert({ project_id: projectId, character_name: 'ROSA', name: 'Ana Ruiz' })).error).toBeNull();
    await heardBy(jordan, riley, 'Ana Ruiz');
    await jordan.stop();
    await riley.stop();
  }, 30_000);
});
