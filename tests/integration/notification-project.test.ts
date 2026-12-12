import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { adminClient, createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Which project a notification is about (20261212210000, BACKLOG 3.53 slice 5b): the database fills notifications.project_id
// from the link, never from the caller, and only with a project the writer can see. Sam owns the project, Jordan is crew,
// Riley is an outsider.
let cast: Cast;
let projectId: string;
const admin = () => adminClient();

const projectOf = async (id: string) =>
  (await admin().from('notifications').select('project_id').eq('id', id).single()).data?.project_id ?? null;

let n = 0;
/** A notification written by `who` (through RLS, as the app's notify() does) to `to`, with this link; returns its id. */
const send = async (who: Persona, to: string, link: string | null, extra: Record<string, unknown> = {}) => {
  const title = `You were mentioned #${++n}`;
  const res = await who.client.from('notifications').insert({ user_id: to, type: 'mention', title, link, created_by: who.id, ...extra });
  if (res.error) throw res.error;
  return (await admin().from('notifications').select('id').eq('user_id', to).eq('title', title).single()).data!.id as string;
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Harbor Mute'));
});
afterAll(async () => {
  await admin().from('notifications').delete().in('user_id', [cast.sam.id, cast.jordan.id, cast.riley.id]);
  await admin().from('projects').delete().eq('id', projectId);
  await destroyCast(cast);
});

describe('notifications.project_id: filled from the link by the database', () => {
  it('the owner and the crew: a link to the project names it, in each form the app writes', async () => {
    expect(await projectOf(await send(cast.sam, cast.jordan.id, `/projects/${projectId}`))).toBe(projectId);
    expect(await projectOf(await send(cast.jordan, cast.sam.id, `/studio?tab=production&project=${projectId}`))).toBe(projectId);
    expect(await projectOf(await send(cast.sam, cast.jordan.id, `/studio?project=${projectId}`))).toBe(projectId);
  });

  it('a call sheet link and a script link name their project', async () => {
    const sheet = (await admin().from('call_sheets').insert({ project_id: projectId, shoot_day: 1 }).select('id').single()).data!.id as string;
    const scriptId = await createScript(cast, projectId);
    const viaSheet = (await admin().from('notifications')
      .insert({ user_id: cast.jordan.id, type: 'call_sheet', title: 'Day 1', link: `/call/${sheet}` }).select('id').single()).data!.id as string;
    expect(await projectOf(viaSheet)).toBe(projectId);
    expect(await projectOf(await send(cast.sam, cast.jordan.id, `/editor?script=${scriptId}`))).toBe(projectId);
  });

  it('a signed-in writer cannot name a project themselves: the link decides', async () => {
    expect(await projectOf(await send(cast.sam, cast.jordan.id, '/projects', { project_id: projectId }))).toBeNull();
  });

  it('the outsider: a link to a project Riley cannot see names no project, and the notification still goes', async () => {
    const id = await send(cast.riley, cast.riley.id, `/projects/${projectId}`);
    expect(await projectOf(id)).toBeNull();
    // …and Riley reads no project id off anyone else's rows.
    const mine = await send(cast.sam, cast.jordan.id, `/projects/${projectId}`);
    expect((await cast.riley.client.from('notifications').select('project_id').eq('id', mine)).data).toEqual([]);
  });

  it('a link with a malformed or unknown id never fails the insert', async () => {
    expect(await projectOf(await send(cast.sam, cast.jordan.id, '/projects/00000000000000000000000000000000-000'))).toBeNull();
    expect(await projectOf(await send(cast.sam, cast.jordan.id, '/projects/9b0c6a52-1f0e-4f39-9d0a-6f3c2a4b5d6e'))).toBeNull();
  });

  it('the recipient cannot move their own row to another project, and reads it on their own row', async () => {
    const id = await send(cast.sam, cast.jordan.id, `/projects/${projectId}`);
    await cast.jordan.client.from('notifications').update({ project_id: null, read: true }).eq('id', id);
    const row = (await admin().from('notifications').select('project_id, read').eq('id', id).single()).data!;
    expect(row).toEqual({ project_id: projectId, read: true });
    expect((await cast.jordan.client.from('notifications').select('project_id').eq('id', id).single()).data?.project_id).toBe(projectId);
  });

  it('review comments and signing answers carry the project their writer was given', async () => {
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try {
      await pg.query(`select internal.notify_signing($1, 'Signed: crew deal memo', 'Jordan signed.')`, [projectId]);
    } finally {
      await pg.end();
    }
    const rows = (await admin().from('notifications').select('project_id').eq('user_id', cast.sam.id).eq('type', 'signing')).data ?? [];
    expect(rows).toEqual([{ project_id: projectId }]);
  });

  it('a project deleted leaves its notifications with no project, not deleted', async () => {
    const other = (await cast.sam.client.from('projects').insert({ title: 'Gone', creator_id: cast.sam.id }).select('id').single()).data!.id as string;
    const id = await send(cast.sam, cast.sam.id, `/projects/${other}`);
    expect(await projectOf(id)).toBe(other);
    await admin().from('projects').delete().eq('id', other);
    expect((await admin().from('notifications').select('project_id').eq('id', id).single()).data).toEqual({ project_id: null });
  });
});
