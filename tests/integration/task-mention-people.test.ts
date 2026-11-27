import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';
import { token } from '@/lib/film/mentions';

// A person @mentioned in a hub task (BACKLOG 3.18, mentions): the task keeps the token, its
// graph label reads it as @name, the person is told through a 'mention' notification, and
// no graph link is made (a person is not an entity). As personas: Sam owns, Jordan is crew,
// Riley is an outsider who can neither tell the crew nor read what they were told.
let cast: Cast;
let projectId: string;
let taskId: string;

const mentions = async (who: 'sam' | 'jordan' | 'riley', userId: string) =>
  (await cast[who].client.from('notifications').select('title, type, link').eq('type', 'mention').eq('user_id', userId)).data ?? [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Task mentions'));
});
afterAll(async () => {
  await adminClient().from('notifications').delete().eq('type', 'mention').in('user_id', [cast.sam.id, cast.jordan.id, cast.riley.id]);
  await destroyCast(cast);
});

describe('a person mentioned in a task', () => {
  it('the task keeps the token and its card label reads @name', async () => {
    const title = `Lock the van with ${token(cast.jordan.id, 'jordan')}`;
    const ins = await cast.sam.client.from('project_tasks').insert({ project_id: projectId, title }).select('id').single();
    expect(ins.error).toBeNull();
    taskId = ins.data!.id;
    const { data } = await cast.sam.client.from('entities').select('label').eq('id', taskId).single();
    expect(data!.label).toBe('Lock the van with @jordan');
  });

  it('is not a graph link: a link to a person is refused, which is why the client leaves people out', async () => {
    const { error } = await cast.sam.client.from('links').insert({ project_id: projectId, from_entity: taskId, to_entity: cast.jordan.id, kind: 'mentions' });
    expect(error).not.toBeNull();
  });

  it('the owner tells the crew member, and only they read it', async () => {
    const { error } = await cast.sam.client.from('notifications').insert({ user_id: cast.jordan.id, type: 'mention', title: 'sam mentioned you in a task', link: `/projects/${projectId}`, read: false });
    expect(error).toBeNull();
    expect(await mentions('jordan', cast.jordan.id)).toHaveLength(1);
    expect(await mentions('sam', cast.jordan.id)).toEqual([]);
    expect(await mentions('riley', cast.jordan.id)).toEqual([]);
  });

  it('crew tell the owner the same way', async () => {
    const { error } = await cast.jordan.client.from('notifications').insert({ user_id: cast.sam.id, type: 'mention', title: 'jordan mentioned you in a task', link: `/projects/${projectId}`, read: false });
    expect(error).toBeNull();
    expect(await mentions('sam', cast.sam.id)).toHaveLength(1);
  });

  it('an outsider cannot tell the crew anything, nor see the task', async () => {
    const { error } = await cast.riley.client.from('notifications').insert({ user_id: cast.jordan.id, type: 'mention', title: 'riley mentioned you', read: false });
    expect(error).not.toBeNull();
    expect((await cast.riley.client.from('project_tasks').select('id').eq('id', taskId)).data).toEqual([]);
    expect((await cast.riley.client.from('entities').select('id').eq('id', taskId)).data).toEqual([]);
  });
});
