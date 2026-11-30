import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject, setCraft } from './support/project';

// Casting slice 2 (4.15): photos on a candidate and the audition day. Sam owns; Jordan is a Production designer (no casting.decide);
// Cleo is a contributor Casting director (holds casting.decide); Riley is an outsider.
let cast: Cast;
let cleo: Persona;
let projectId: string;
let otherProject: string;
let candidate: string;
let image: string;
let otherImage: string;
let video: string;

const addMedia = async (project: string, kind: string, title: string) => {
  const r = await cast.sam.client.from('media').insert({ project_id: project, kind, title, external_url: `https://example.com/${title}` }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
};

beforeAll(async () => {
  cast = await createCast();
  cleo = await createPersona('cleo');
  ({ projectId } = await createCrewedProject(cast, 'Casting photos')); await setCraft(projectId, cast.jordan.id, 'Line producer');
  ({ projectId: otherProject } = await createCrewedProject(cast, 'Casting photos elsewhere'));
  await adminClient().from('project_crew').insert({ project_id: projectId, user_id: cleo.id, role: 'contributor', craft: 'Casting director', status: 'confirmed' });
  const c = await cast.sam.client.from('casting_candidates').insert({ project_id: projectId, character_name: 'MAYA', name: 'Ana Reyes' }).select('id').single();
  expect(c.error).toBeNull();
  candidate = c.data!.id;
  image = await addMedia(projectId, 'image', 'headshot.jpg');
  video = await addMedia(projectId, 'video', 'reel.mp4');
  otherImage = await addMedia(otherProject, 'image', 'elsewhere.jpg');
});
afterAll(async () => { await destroyCast({ ...cast, cleo }); });

const photos = (c: any) => c.from('casting_candidate_photos');
const link = (media: string, project = projectId, cand = candidate) => ({ project_id: project, candidate_id: cand, media_id: media });

describe('candidate photos', () => {
  it('the owner attaches a library image and it reads back', async () => {
    expect((await photos(cast.sam.client).insert(link(image))).error).toBeNull();
    const { data } = await photos(cast.sam.client).select('media_id').eq('candidate_id', candidate);
    expect(data).toEqual([{ media_id: image }]);
  });
  it('the same photo twice is refused', async () => {
    expect((await photos(cast.sam.client).insert(link(image))).error?.code).toBe('23505');
  });
  it('a video is refused: only images are photos', async () => {
    expect((await photos(cast.sam.client).insert(link(video))).error).not.toBeNull();
  });
  it('a photo cannot be repointed at a video or another project by an update', async () => {
    expect((await photos(cast.sam.client).update({ media_id: video }).eq('candidate_id', candidate).eq('media_id', image)).error).not.toBeNull();
    expect((await photos(cast.sam.client).update({ media_id: otherImage }).eq('candidate_id', candidate).eq('media_id', image)).error).not.toBeNull();
  });
  it('an image from another project is refused', async () => {
    expect((await photos(cast.sam.client).insert(link(otherImage))).error).not.toBeNull();
    expect((await photos(cast.sam.client).insert(link(otherImage, otherProject))).error).not.toBeNull();
  });
  it('crew with casting.decide can attach and remove; crew without can read only', async () => {
    const second = await addMedia(projectId, 'image', 'second.jpg');
    expect((await photos(cleo.client).insert(link(second))).error).toBeNull();
    expect((await photos(cast.jordan.client).select('media_id').eq('candidate_id', candidate)).data).toHaveLength(2);
    const third = await addMedia(projectId, 'image', 'third.jpg');
    expect((await photos(cast.jordan.client).insert(link(third))).error).not.toBeNull();
    await photos(cast.jordan.client).delete().eq('candidate_id', candidate).eq('media_id', second);
    expect((await photos(cast.sam.client).select('media_id').eq('candidate_id', candidate).eq('media_id', second)).data).toHaveLength(1);
    expect((await photos(cleo.client).delete().eq('candidate_id', candidate).eq('media_id', second)).error).toBeNull();
    expect((await photos(cast.sam.client).select('media_id').eq('candidate_id', candidate).eq('media_id', second)).data).toEqual([]);
  });
  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await photos(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await photos(cast.riley.client).insert(link(image))).error).not.toBeNull();
    expect((await photos(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
  it('deleting the candidate or the image takes the photo with it', async () => {
    const extra = await addMedia(projectId, 'image', 'gone.jpg');
    expect((await photos(cast.sam.client).insert(link(extra))).error).toBeNull();
    expect((await cast.sam.client.from('media').delete().eq('id', extra)).error).toBeNull();
    expect((await photos(cast.sam.client).select('media_id').eq('media_id', extra)).data).toEqual([]);
  });
});

describe('who keeps the shortlist (casting.decide)', () => {
  it('a casting director adds a candidate; a designer cannot', async () => {
    const row = { project_id: projectId, character_name: 'JUDE', name: 'Bo Lin' };
    expect((await cast.jordan.client.from('casting_candidates').insert(row)).error).not.toBeNull();
    expect((await cleo.client.from('casting_candidates').insert(row)).error).toBeNull();
  });
});

describe('audition days', () => {
  let day: string;
  const days = (c: any) => c.from('casting_audition_days');
  const slots = (c: any) => c.from('casting_audition_slots');

  it('a casting director plans a day; the date is unique per project', async () => {
    const r = await days(cleo.client).insert({ project_id: projectId, day_date: '2026-12-05', general_call: '09:00', slot_minutes: 20, location_address: '12 Pier Rd' }).select('id').single();
    expect(r.error).toBeNull();
    day = r.data.id;
    expect((await days(cleo.client).insert({ project_id: projectId, day_date: '2026-12-05' })).error?.code).toBe('23505');
  });
  it('rejects a silly slot length', async () => {
    expect((await days(cast.sam.client).insert({ project_id: projectId, day_date: '2026-12-06', slot_minutes: 1 })).error).not.toBeNull();
  });
  it('slots tie a candidate to the day; one slot per candidate', async () => {
    expect((await slots(cleo.client).insert({ project_id: projectId, day_id: day, candidate_id: candidate, slot_time: '09:00' })).error).toBeNull();
    expect((await slots(cleo.client).insert({ project_id: projectId, day_id: day, candidate_id: candidate, slot_time: '09:20' })).error?.code).toBe('23505');
  });
  it('a candidate from another project cannot be put on the day', async () => {
    const foreign = await cast.sam.client.from('casting_candidates').insert({ project_id: otherProject, character_name: 'X', name: 'Elsewhere' }).select('id').single();
    expect(foreign.error).toBeNull();
    expect((await slots(cast.sam.client).insert({ project_id: projectId, day_id: day, candidate_id: foreign.data!.id, slot_time: '09:40' })).error).not.toBeNull();
  });
  it('a designer reads the day but changes nothing', async () => {
    expect((await days(cast.jordan.client).select('id').eq('project_id', projectId)).data).toHaveLength(1);
    expect((await slots(cast.jordan.client).select('id').eq('project_id', projectId)).data).toHaveLength(1);
    expect((await days(cast.jordan.client).insert({ project_id: projectId, day_date: '2026-12-07' })).error).not.toBeNull();
    await days(cast.jordan.client).update({ issued_at: new Date().toISOString() }).eq('id', day);
    await slots(cast.jordan.client).delete().eq('day_id', day);
    expect((await days(cast.sam.client).select('issued_at').eq('id', day).single()).data?.issued_at).toBeNull();
    expect((await slots(cast.sam.client).select('id').eq('day_id', day)).data).toHaveLength(1);
  });
  it('an outsider and anon see nothing and write nothing', async () => {
    expect((await days(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await slots(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await days(cast.riley.client).insert({ project_id: projectId, day_date: '2026-12-08' })).error).not.toBeNull();
    expect((await slots(cast.riley.client).insert({ project_id: projectId, day_id: day, candidate_id: candidate, slot_time: '10:00' })).error).not.toBeNull();
    expect((await days(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
  it('authorship cannot be forged: created_by and issued_by are the caller, and never move', async () => {
    const forged = await days(cleo.client).insert({ project_id: projectId, day_date: '2026-12-09', created_by: cast.jordan.id });
    expect(forged.error).not.toBeNull();
    // issued_by is set by the database, whatever the client sends
    expect((await days(cleo.client).update({ issued_at: new Date().toISOString(), issued_by: cast.jordan.id, created_by: cast.jordan.id }).eq('id', day)).error).toBeNull();
    const { data } = await days(cast.sam.client).select('created_by, issued_by').eq('id', day).single();
    expect(data).toEqual({ created_by: cleo.id, issued_by: cleo.id });
    // withdrawing the day clears who issued it
    expect((await days(cleo.client).update({ issued_at: null }).eq('id', day)).error).toBeNull();
    expect((await days(cast.sam.client).select('issued_by').eq('id', day).single()).data).toEqual({ issued_by: null });
  });
  it('the owner issues the day, and removing the candidate removes the slot', async () => {
    expect((await days(cast.sam.client).update({ issued_at: new Date().toISOString() }).eq('id', day)).error).toBeNull();
    expect((await cast.sam.client.from('casting_candidates').delete().eq('id', candidate)).error).toBeNull();
    expect((await slots(cast.sam.client).select('id').eq('day_id', day)).data).toEqual([]);
  });
});
