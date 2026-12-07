import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// A self-tape on a candidate (4.15). Sam owns; Jordan is a Production designer (no casting.decide);
// Cleo is a contributor Casting director (holds casting.decide); Riley is an outsider.
let cast: Cast;
let cleo: Persona;
let projectId: string;
let otherProject: string;
let candidate: string;
let video: string;
let link: string;
let image: string;
let otherVideo: string;

const addMedia = async (project: string, kind: string, title: string) => {
  const r = await cast.sam.client.from('media').insert({ project_id: project, kind, title, external_url: `https://example.com/${title}` }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
};
const tapes = (c: Persona['client']) => c.from('casting_candidate_tapes');
const row = (media: string, project = projectId, cand = candidate) => ({ project_id: project, candidate_id: cand, media_id: media });

beforeAll(async () => {
  cast = await createCast();
  cleo = await createPersona('cleo');
  ({ projectId } = await createCrewedProject(cast, 'Casting tapes'));
  ({ projectId: otherProject } = await createCrewedProject(cast, 'Casting tapes elsewhere'));
  await adminClient().from('project_crew').insert({ project_id: projectId, user_id: cleo.id, role: 'contributor', craft: 'Casting director', status: 'confirmed' });
  const c = await cast.sam.client.from('casting_candidates').insert({ project_id: projectId, character_name: 'MAYA', name: 'Ana Reyes' }).select('id').single();
  expect(c.error).toBeNull();
  candidate = c.data!.id;
  video = await addMedia(projectId, 'video', 'tape1.mp4');
  link = await addMedia(projectId, 'link', 'tape2');
  image = await addMedia(projectId, 'image', 'headshot.jpg');
  otherVideo = await addMedia(otherProject, 'video', 'elsewhere.mp4');
});
afterAll(async () => { await destroyCast({ ...cast, cleo }); });

describe('candidate tapes', () => {
  it('the owner attaches a library video and a link and they read back', async () => {
    expect((await tapes(cast.sam.client).insert(row(video))).error).toBeNull();
    expect((await tapes(cast.sam.client).insert(row(link))).error).toBeNull();
    const { data } = await tapes(cast.sam.client).select('media_id').eq('candidate_id', candidate);
    expect((data ?? []).map((r) => r.media_id).sort()).toEqual([video, link].sort());
  });
  it('the same tape twice is refused', async () => {
    expect((await tapes(cast.sam.client).insert(row(video))).error?.code).toBe('23505');
  });
  it('an image is refused: only a video or a link is a tape', async () => {
    expect((await tapes(cast.sam.client).insert(row(image))).error).not.toBeNull();
  });
  it('a tape cannot be repointed at an image or another project by an update', async () => {
    expect((await tapes(cast.sam.client).update({ media_id: image }).eq('candidate_id', candidate).eq('media_id', video)).error).not.toBeNull();
    expect((await tapes(cast.sam.client).update({ media_id: otherVideo }).eq('candidate_id', candidate).eq('media_id', video)).error).not.toBeNull();
  });
  it('a video from another project is refused', async () => {
    expect((await tapes(cast.sam.client).insert(row(otherVideo))).error).not.toBeNull();
    expect((await tapes(cast.sam.client).insert(row(otherVideo, otherProject))).error).not.toBeNull();
  });
  it('crew with casting.decide can attach and remove; crew without can read only', async () => {
    const second = await addMedia(projectId, 'video', 'tape3.mp4');
    expect((await tapes(cleo.client).insert(row(second))).error).toBeNull();
    expect((await tapes(cast.jordan.client).select('media_id').eq('candidate_id', candidate)).data).toHaveLength(3);
    const third = await addMedia(projectId, 'video', 'tape4.mp4');
    expect((await tapes(cast.jordan.client).insert(row(third))).error).not.toBeNull();
    await tapes(cast.jordan.client).delete().eq('candidate_id', candidate).eq('media_id', second);
    expect((await tapes(cast.sam.client).select('media_id').eq('media_id', second)).data).toHaveLength(1);
    expect((await tapes(cleo.client).delete().eq('candidate_id', candidate).eq('media_id', second)).error).toBeNull();
    expect((await tapes(cast.sam.client).select('media_id').eq('media_id', second)).data).toEqual([]);
  });
  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await tapes(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await tapes(cast.riley.client).insert(row(video))).error).not.toBeNull();
    expect((await tapes(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
  it('deleting the library item or the candidate takes the tape with it', async () => {
    const extra = await addMedia(projectId, 'video', 'gone.mp4');
    expect((await tapes(cast.sam.client).insert(row(extra))).error).toBeNull();
    expect((await cast.sam.client.from('media').delete().eq('id', extra)).error).toBeNull();
    expect((await tapes(cast.sam.client).select('media_id').eq('media_id', extra)).data).toEqual([]);
    expect((await cast.sam.client.from('casting_candidates').delete().eq('id', candidate)).error).toBeNull();
    expect((await tapes(cast.sam.client).select('media_id').eq('candidate_id', candidate)).data).toEqual([]);
  });
});
