import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

// Storyboard marks (arrows on a frame, tags) ride the shots row policy: the owner and the crew write them, an outsider sees
// and changes nothing, and the database keeps them small.
let cast: Cast;
let projectId: string;
let shotId: string;

const TEXT = 'INT. CAVE - NIGHT\n\nSam lights a match.\n';
const arrow = { x1: 100, y1: 100, x2: 800, y2: 450 };

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Marks'));
  const scriptId = await createScript(cast, projectId, TEXT);
  const scenes = await createStudioApi(cast.sam.client).syncScriptScenes(scriptId, parseScript(TEXT).scenes);
  const { data, error } = await cast.sam.client.from('shots').insert({ project_id: projectId, scene_id: scenes[0].id, shot_number: '1A' }).select('id, frame_arrows, frame_tags').single();
  expect(error).toBeNull();
  expect(data).toMatchObject({ frame_arrows: [], frame_tags: [] });
  shotId = data!.id;
});

afterAll(async () => {
  await destroyCast(cast);
});

describe('shots.frame_arrows and frame_tags', () => {
  it('the owner draws arrows and tags a frame', async () => {
    const { data, error } = await cast.sam.client.from('shots').update({ frame_arrows: [arrow], frame_tags: ['push in', 'OTS'] }).eq('id', shotId).select('frame_arrows, frame_tags').single();
    expect(error).toBeNull();
    expect(data).toEqual({ frame_arrows: [arrow], frame_tags: ['push in', 'OTS'] });
  });

  it('crew on the project reads and changes them', async () => {
    const read = await cast.jordan.client.from('shots').select('frame_arrows, frame_tags').eq('id', shotId).single();
    expect(read.data).toEqual({ frame_arrows: [arrow], frame_tags: ['push in', 'OTS'] });
    const { error } = await cast.jordan.client.from('shots').update({ frame_tags: ['match cut'] }).eq('id', shotId);
    expect(error).toBeNull();
    const after = await cast.sam.client.from('shots').select('frame_tags').eq('id', shotId).single();
    expect(after.data?.frame_tags).toEqual(['match cut']);
  });

  it('an outsider sees nothing and changes nothing', async () => {
    const read = await cast.riley.client.from('shots').select('frame_arrows, frame_tags').eq('id', shotId);
    expect(read.data).toEqual([]);
    const write = await cast.riley.client.from('shots').update({ frame_arrows: [] }).eq('id', shotId).select('id');
    expect(write.data ?? []).toEqual([]);
    const still = await cast.sam.client.from('shots').select('frame_arrows').eq('id', shotId).single();
    expect(still.data?.frame_arrows).toEqual([arrow]);
  });

  it('the database keeps them small and well formed', async () => {
    const tooMany = await cast.sam.client.from('shots').update({ frame_arrows: Array.from({ length: 13 }, () => arrow) }).eq('id', shotId);
    expect(tooMany.error?.message).toMatch(/shots_frame_arrows_shape/);
    const notAList = await cast.sam.client.from('shots').update({ frame_arrows: { x1: 1 } }).eq('id', shotId);
    expect(notAList.error?.message).toMatch(/shots_frame_arrows_shape/);
    const nineTags = await cast.sam.client.from('shots').update({ frame_tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }).eq('id', shotId);
    expect(nineTags.error?.message).toMatch(/shots_frame_tags_shape/);
    const longTags = await cast.sam.client.from('shots').update({ frame_tags: ['x'.repeat(130), 'y'.repeat(130)] }).eq('id', shotId);
    expect(longTags.error?.message).toMatch(/shots_frame_tags_shape/);
  });
});
