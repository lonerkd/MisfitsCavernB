import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, setVisibility } from './support/project';

// Characters (4.8, 20270102003000): relationship kinds per direction and voice samples.
//   kind_back: one nullable column, written by whoever shapes the project (same rule as the row).
//   voice samples: read = anyone who can open the project; add and remove = whoever shapes it; audio only; five a character.
// Sam is the owner, Jordan crew (contributor, then viewer), Riley an outsider.
const BUCKET = 'character-voices';
let cast: Cast;
let projectId: string;
let characterId: string;
let otherCharacterId: string;
let strangerCharacterId: string;
const uploaded: string[] = [];

const audio = (bytes = 64) => new Blob([new Uint8Array(bytes)], { type: 'audio/webm' });
const sample = (path: string, extra: object = {}) => ({
  character_id: characterId, project_id: projectId, storage_path: path, label: 'Take one', mime_type: 'audio/webm', size_bytes: 64, ...extra,
});
const samples = (c: Cast['sam']['client']) => c.from('character_voice_samples');

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Character voices'));
  await setVisibility(cast, projectId, 'team');
  await cast.sam.client.from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  const scriptId = await createScript(cast, projectId);
  const make = async (script: string, name: string) => {
    const r = await cast.sam.client.from('script_characters').insert({ script_id: script, name }).select('id').single();
    if (r.error) throw r.error;
    return r.data.id as string;
  };
  characterId = await make(scriptId, 'MAYA');
  otherCharacterId = await make(scriptId, 'BEN');
  // A character on another project's script: a sample for it cannot be filed under this project.
  const other = await cast.sam.client.from('projects').insert({ title: 'Other', creator_id: cast.sam.id }).select('id').single();
  if (other.error) throw other.error;
  strangerCharacterId = await make(await createScript(cast, other.data.id), 'REX');
});
afterAll(async () => {
  if (uploaded.length) await adminClient().storage.from(BUCKET).remove(uploaded);
  await destroyCast(cast);
});

describe('kind_back on a relationship', () => {
  it('is written and read beside kind, and may be left empty', async () => {
    const ins = await cast.sam.client.from('character_relationships')
      .insert({ project_id: projectId, character_id: characterId, other_id: otherCharacterId, kind: 'Mentor', kind_back: 'Student', created_by: cast.sam.id })
      .select('kind, kind_back').single();
    expect(ins.error).toBeNull();
    expect(ins.data).toEqual({ kind: 'Mentor', kind_back: 'Student' });
    // Jordan shapes the project (contributor): can change it; Riley sees nothing.
    expect((await cast.jordan.client.from('character_relationships').update({ kind_back: 'Protégé' }).eq('character_id', characterId).select('kind_back').single()).data?.kind_back).toBe('Protégé');
    expect((await cast.riley.client.from('character_relationships').select('kind_back').eq('project_id', projectId)).data).toHaveLength(0);
    expect((await cast.sam.client.from('character_relationships').update({ kind_back: null }).eq('character_id', characterId).select('kind_back').single()).data?.kind_back).toBeNull();
  });

  it('refuses a blank or over-long answer from the other side', async () => {
    const bad = (kind_back: string) => cast.sam.client.from('character_relationships').update({ kind_back }).eq('character_id', characterId);
    expect((await bad('   ')).error).not.toBeNull();
    expect((await bad('x'.repeat(61))).error).not.toBeNull();
  });
});

describe('character voice samples', () => {
  it('the owner adds a sample with its file, and the crew hear it; an outsider does not', async () => {
    const path = `${projectId}/${characterId}/take-one.webm`;
    expect((await cast.sam.client.storage.from(BUCKET).upload(path, audio(), { contentType: 'audio/webm' })).error).toBeNull();
    uploaded.push(path);
    const ins = await samples(cast.sam.client).insert(sample(path, { created_by: cast.sam.id })).select('id, label').single();
    expect(ins.error).toBeNull();

    expect((await samples(cast.jordan.client).select('id').eq('character_id', characterId)).data).toHaveLength(1);
    expect((await cast.jordan.client.storage.from(BUCKET).createSignedUrl(path, 60)).error).toBeNull();
    expect((await samples(cast.riley.client).select('id').eq('character_id', characterId)).data).toHaveLength(0);
    expect((await cast.riley.client.storage.from(BUCKET).createSignedUrl(path, 60)).error).not.toBeNull();
  });

  it('crew who only view the project can hear but not add or remove', async () => {
    await cast.sam.client.from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    const path = `${projectId}/${characterId}/viewer.webm`;
    expect((await cast.jordan.client.storage.from(BUCKET).upload(path, audio(), { contentType: 'audio/webm' })).error).not.toBeNull();
    expect((await samples(cast.jordan.client).insert(sample(path, { created_by: cast.jordan.id }))).error).not.toBeNull();
    await samples(cast.jordan.client).delete().eq('character_id', characterId);
    expect((await samples(cast.sam.client).select('id').eq('character_id', characterId)).data).toHaveLength(1);
    expect((await samples(cast.jordan.client).select('id').eq('character_id', characterId)).data).toHaveLength(1);
    await cast.sam.client.from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  });

  it('is audio only, a sensible size, filed under its own project and character, and never another writer’s name', async () => {
    const path = `${projectId}/${characterId}/odd.webm`;
    expect((await samples(cast.sam.client).insert(sample(path, { mime_type: 'image/png', created_by: cast.sam.id }))).error).not.toBeNull();
    expect((await samples(cast.sam.client).insert(sample(path, { size_bytes: 10485761, created_by: cast.sam.id }))).error).not.toBeNull();
    expect((await samples(cast.sam.client).insert(sample(path, { label: '  ', created_by: cast.sam.id }))).error).not.toBeNull();
    expect((await samples(cast.sam.client).insert(sample(`${projectId}/${otherCharacterId}/odd.webm`, { created_by: cast.sam.id }))).error).not.toBeNull();
    expect((await samples(cast.sam.client).insert(sample(path, { created_by: cast.jordan.id }))).error).not.toBeNull();
    // A character of another project cannot take a sample under this one.
    expect((await samples(cast.sam.client).insert(sample(`${projectId}/${strangerCharacterId}/odd.webm`, { character_id: strangerCharacterId, created_by: cast.sam.id }))).error).not.toBeNull();
    // The bucket takes no image.
    expect((await cast.sam.client.storage.from(BUCKET).upload(`${projectId}/${characterId}/pic.png`, new Blob([new Uint8Array(8)], { type: 'image/png' }), { contentType: 'image/png' })).error).not.toBeNull();
  });

  it('a character holds at most five, and a sample can be removed to make room', async () => {
    for (let i = 2; i <= 5; i++) {
      const r = await samples(cast.sam.client).insert(sample(`${projectId}/${characterId}/take-${i}.webm`, { label: `Take ${i}`, created_by: cast.sam.id }));
      expect(r.error).toBeNull();
    }
    const sixth = await samples(cast.sam.client).insert(sample(`${projectId}/${characterId}/take-6.webm`, { label: 'Take 6', created_by: cast.sam.id }));
    expect(sixth.error).not.toBeNull();
    const first = (await samples(cast.sam.client).select('id').eq('character_id', characterId).order('created_at').limit(1).single()).data!;
    expect((await samples(cast.sam.client).delete().eq('id', first.id)).error).toBeNull();
    expect((await samples(cast.sam.client).insert(sample(`${projectId}/${characterId}/take-6.webm`, { label: 'Take 6', created_by: cast.sam.id }))).error).toBeNull();
  });

  it('is never edited in place', async () => {
    const up = await samples(cast.sam.client).update({ label: 'Changed' }).eq('character_id', characterId).select('id');
    expect(up.data ?? []).toHaveLength(0);
  });
});
