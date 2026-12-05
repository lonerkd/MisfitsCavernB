import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Undo for deleting a review draft (BACKLOG 3.60): the database keeps a deleted draft for a day where no client can read it, and
// public.restore_draft_version puts the exact row (same id, number and snapshot) and its team comments back for someone who shapes the
// project. A client still cannot write a number or a snapshot, and a project or script deleted whole leaves nothing behind.
let cast: Cast;
let projectId: string;
let scriptId: string;

const admin = () => adminClient();
// The kept table is in the internal schema, which the API does not expose: look at it, and age it, with a direct connection.
async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await pg.connect();
  try { return (await pg.query(text, params)).rows as T[]; } finally { await pg.end(); }
}
const sam = () => cast.sam.client as any;
const draft = async (label = 'Round') => {
  const r = await sam().from('item_versions').insert({ project_id: projectId, script_id: scriptId, label }).select('id, number, snapshot, created_by').single();
  expect(r.error).toBeNull();
  return r.data as { id: string; number: number; snapshot: string; created_by: string };
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Draft restore'));
  scriptId = await createScript(cast, projectId, 'INT. KITCHEN - DAY\n\nFirst words.');
});
afterAll(async () => { await destroyCast(cast); });

describe('putting a deleted draft back', () => {
  it('restores the same row, with the words it was made from and its comments, even after the script changed', async () => {
    const d = await draft('Round A');
    // Team comments are written on sent versions through the app; a service-role insert stands in for one kept with a draft.
    expect((await admin().from('review_comments').insert({ version_id: d.id, author_id: cast.sam.id, body: 'Tighten the opening' })).error).toBeNull();
    expect((await sam().from('item_versions').delete().eq('id', d.id)).error).toBeNull();
    expect((await sam().from('item_versions').select('id').eq('id', d.id)).data).toEqual([]);
    // The words move on while the draft is gone: the restored draft must still hold the words it was made from.
    expect((await admin().from('scripts').update({ content: 'INT. KITCHEN - DAY\n\nSecond words.' }).eq('id', scriptId)).error).toBeNull();

    const res = await sam().rpc('restore_draft_version', { p_version: d.id });
    expect(res.error).toBeNull();
    const back = (await sam().from('item_versions').select('id, number, snapshot, status, created_by, label').eq('id', d.id).single()).data;
    expect(back).toEqual({ id: d.id, number: d.number, snapshot: 'INT. KITCHEN - DAY\n\nFirst words.', status: 'draft', created_by: d.created_by, label: 'Round A' });
    expect((await sam().from('review_comments').select('body').eq('version_id', d.id)).data).toEqual([{ body: 'Tighten the opening' }]);
    // The tombstone is used up: a second restore has nothing to put back.
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error?.code).toBe('P0002');
  });

  it('refuses once a newer version has taken the number, and leaves the newer one alone', async () => {
    const d = await draft('Round B');
    await sam().from('item_versions').delete().eq('id', d.id);
    const newer = await draft('Round C'); // the database numbers it max + 1, which is the number the deleted draft had
    expect(newer.number).toBe(d.number);
    const res = await sam().rpc('restore_draft_version', { p_version: d.id });
    expect(res.error?.code).toBe('23505');
    expect((await sam().from('item_versions').select('id').eq('id', newer.id)).data).toHaveLength(1);
    expect((await sam().from('item_versions').select('id').eq('id', d.id)).data).toEqual([]);
  });

  it('an outsider and a signed-out visitor cannot put a draft back (and crew only if they could delete it)', async () => {
    const d = await draft('Round D');
    await sam().from('item_versions').delete().eq('id', d.id);
    // Crew who may not shape the project (a viewer) cannot either; crew who may (a contributor, who may also delete a draft) can.
    const demote = await admin().from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect(demote.error).toBeNull();
    expect((await (cast.jordan.client as any).rpc('restore_draft_version', { p_version: d.id })).error?.code).toBe('42501');
    await admin().from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect((await (cast.riley.client as any).rpc('restore_draft_version', { p_version: d.id })).error).not.toBeNull();
    expect((await (anonClient() as any).rpc('restore_draft_version', { p_version: d.id })).error).not.toBeNull();
    expect((await sam().from('item_versions').select('id').eq('id', d.id)).data).toEqual([]);
    // The owner still can.
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error).toBeNull();
  });

  it('nobody reads or writes what the database kept, and a client still cannot choose a number or a snapshot', async () => {
    const d = await draft('Round E');
    await sam().from('item_versions').delete().eq('id', d.id);
    const peek = await (sam() as any).schema('internal').from('deleted_draft_versions').select('id');
    expect(peek.error).not.toBeNull();
    const forged = await sam().from('item_versions').insert({ project_id: projectId, script_id: scriptId, number: 99, snapshot: 'forged' });
    expect(forged.error).not.toBeNull();
    const plain = (await sam().from('item_versions').insert({ project_id: projectId, script_id: scriptId }).select('number, snapshot').single()).data;
    expect(plain.snapshot).toBe('INT. KITCHEN - DAY\n\nSecond words.');
    expect(plain.number).not.toBe(99);
  });

  it('a sent version is still not deletable, so nothing of it is kept', async () => {
    const d = await draft('Round F');
    await sam().from('item_versions').update({ status: 'sent' }).eq('id', d.id);
    await sam().from('item_versions').delete().eq('id', d.id);
    expect((await sam().from('item_versions').select('id').eq('id', d.id)).data).toHaveLength(1);
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error?.code).toBe('P0002');
  });

  it('deleting a script or a whole project, with drafts on it, still works and keeps nothing', async () => {
    const own = await createScript(cast, projectId, 'EXT. PIER - DAY\n\nBoats.');
    const d = (await sam().from('item_versions').insert({ project_id: projectId, script_id: own }).select('id').single()).data;
    expect((await sam().from('scripts').delete().eq('id', own)).error).toBeNull();
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error?.code).toBe('P0002');

    const { projectId: p2 } = await createCrewedProject(cast, 'Draft restore, deleted whole');
    const s2 = await createScript(cast, p2, 'INT. ROOM - DAY\n\nX.');
    const d2 = (await sam().from('item_versions').insert({ project_id: p2, script_id: s2 }).select('id').single()).data;
    expect((await admin().from('projects').delete().eq('id', p2)).error).toBeNull();
    expect((await sam().rpc('restore_draft_version', { p_version: d2.id })).error?.code).toBe('P0002');
  });

  it('a script or project deleted after the draft took the kept words with it', async () => {
    const s = await createScript(cast, projectId, 'INT. LOFT - DAY\n\nSecret words.');
    const d = (await sam().from('item_versions').insert({ project_id: projectId, script_id: s }).select('id').single()).data;
    await sam().from('item_versions').delete().eq('id', d.id);
    expect(await sql('select id from internal.deleted_draft_versions where id = $1', [d.id])).toHaveLength(1);
    await sam().from('scripts').delete().eq('id', s);
    expect(await sql('select id from internal.deleted_draft_versions where id = $1', [d.id])).toHaveLength(0);
  });

  it('a draft kept for more than a day is gone when a restore is asked', async () => {
    const d = await draft('Round old');
    await sam().from('item_versions').delete().eq('id', d.id);
    await sql("update internal.deleted_draft_versions set deleted_at = now() - interval '2 days' where id = $1", [d.id]);
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error?.code).toBe('P0002');
  });

  it('a person who is gone by the time the draft is restored is cleared, as the live rows would have been', async () => {
    const d = await draft('Round ghost');
    await admin().from('review_comments').insert({ version_id: d.id, author_id: cast.sam.id, body: 'Old note' });
    await sam().from('item_versions').delete().eq('id', d.id);
    const gone = '00000000-0000-4000-8000-00000000dead';
    await sql("update internal.deleted_draft_versions set version = jsonb_set(version, '{created_by}', to_jsonb($2::text)), comments = (select jsonb_agg(jsonb_set(c, '{author_id}', to_jsonb($2::text))) from jsonb_array_elements(comments) c) where id = $1", [d.id, gone]);
    expect((await sam().rpc('restore_draft_version', { p_version: d.id })).error).toBeNull();
    expect((await sam().from('item_versions').select('created_by').eq('id', d.id).single()).data.created_by).toBeNull();
    expect((await sam().from('review_comments').select('author_id, body').eq('version_id', d.id)).data).toEqual([{ author_id: null, body: 'Old note' }]);
  });

  it('an hourly job prunes what was kept past a day', async () => {
    expect(await sql("select jobname from cron.job where jobname = 'prune-deleted-draft-versions'")).toHaveLength(1);
  });
});
