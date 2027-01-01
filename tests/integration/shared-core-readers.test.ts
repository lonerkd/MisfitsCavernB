import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';
import { adminClient } from './support/personas';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { addBeat, forgetLinkedArcBeats, listLinkedArcBeats } from '@/lib/characters/arcs';
import { listOpenCastingCalls } from '@/lib/supabase/jobs';
import { listRecordLinkSummary } from '@/lib/supabase/productionRecords';

// BACKLOG 3.79: the readers of the shared core's links read what each persona may see. Sam (owner) and Jordan (crew) read the
// arc beats that name a scene with whose arc each is, the open casting calls by character, and a record that names only a
// character; Riley (outsider) reads none of them.
let cast: Cast;
let projectId: string;
let sceneId: string;
let storyCharacterId: string;
const text = 'INT. KITCHEN - DAY\n\nANNA\nQuiet.\n\nINT. GARDEN - DAY\n\nBirds.\n';

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Shared core readers'));
  const scriptId = await createScript(cast, projectId, text);
  await createStudioApi(cast.sam.client).syncScriptScenes(scriptId, parseScript(text, 'screenplay').scenes);
  const c = cast.sam.client;
  sceneId = (await c.from('scenes').select('id').eq('project_id', projectId).eq('scene_number', 2).single()).data!.id;
  const card = await c.from('script_characters').insert({ script_id: scriptId, name: 'ANNA' }).select('id').single();
  expect(card.error).toBeNull();
  await addBeat({ projectId, characterId: card.data!.id, userId: cast.sam.id, label: 'The turn', sceneRef: '2', position: 0 });
  await addBeat({ projectId, characterId: card.data!.id, userId: cast.sam.id, label: 'Typed only', sceneRef: '99', position: 1 });
  const story = await adminClient().from('characters').upsert({ project_id: projectId, name: 'ANNA' }, { onConflict: 'project_id,name' }).select('id').single();
  expect(story.error).toBeNull();
  storyCharacterId = story.data!.id;
  const job = await adminClient().from('jobs').insert({ project_id: projectId, title: 'ANNA, lead', role: 'Actor', created_by: cast.sam.id, character_id: storyCharacterId, character_name: 'ANNA', status: 'open' });
  expect(job.error).toBeNull();
  const rec = await adminClient().from('production_records').insert({ project_id: projectId, kind: 'costumes', item_id: 'cost-1', data: {}, character_id: storyCharacterId, created_by: cast.sam.id });
  expect(rec.error).toBeNull();
});
afterAll(async () => { await destroyCast(cast); });

const as = (who: 'sam' | 'jordan' | 'riley') => { holder.client = cast[who].client; forgetLinkedArcBeats(); };

describe('the shared core readers', () => {
  it('reads the arc beats that name a scene by id, with the character, for the owner and the crew', async () => {
    for (const who of ['sam', 'jordan'] as const) {
      as(who);
      const beats = await listLinkedArcBeats(projectId);
      expect(beats.map((b) => [b.label, b.scene_id, b.character])).toEqual([['The turn', sceneId, 'ANNA']]);
    }
  });

  it('reads the open casting calls by character, and a record that names only a character', async () => {
    for (const who of ['sam', 'jordan'] as const) {
      as(who);
      expect((await listOpenCastingCalls(projectId)).map((j) => j.character_id)).toEqual([storyCharacterId]);
      const records = await listRecordLinkSummary(projectId);
      expect(records.filter((r) => r.character_id === storyCharacterId).map((r) => r.kind)).toEqual(['costumes']);
    }
  });

  it('gives an outsider no beats and no records', async () => {
    as('riley');
    expect(await listLinkedArcBeats(projectId)).toEqual([]);
    expect(await listRecordLinkSummary(projectId)).toEqual([]);
  });
});
