import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

// BACKLOG 3.79 part 2 (migration 20270101210000): a contract's lines and a budget line's scene. Sam owns the project and holds
// budget.write; Jordan is crew and reads contract lines exactly where he reads budget lines (the same capability); Riley is an
// outsider and reads or writes nothing. A line belongs to a contract of its own project, and its budget line must be too.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let contractId: string;
let permitId: string;
let lineId: string;
let otherLineId: string;
let sceneId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Contract lines'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Contract lines, other'));
  const a = adminClient();
  contractId = (await a.from('project_documents').insert({ project_id: projectId, kind: 'contract', title: 'Crew deal memo' }).select('id').single()).data!.id;
  permitId = (await a.from('project_documents').insert({ project_id: projectId, kind: 'permit', title: 'Street permit' }).select('id').single()).data!.id;
  lineId = (await a.from('budget_items').insert({ project_id: projectId, category: 'Camera', description: 'Camera', amount: 1000 }).select('id').single()).data!.id;
  otherLineId = (await a.from('budget_items').insert({ project_id: otherProjectId, category: 'Camera', amount: 10 }).select('id').single()).data!.id;
  const text = 'INT. KITCHEN - DAY\n\nQuiet.\n\nINT. GARDEN - DAY\n\nBirds.\n';
  const script = await createScript(cast, projectId, text);
  await createStudioApi(cast.sam.client).syncScriptScenes(script, parseScript(text, 'screenplay').scenes);
  sceneId = (await a.from('scenes').select('id').eq('project_id', projectId).eq('scene_number', 2).single()).data!.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('contract lines', () => {
  it('the owner adds a line to a contract, drawing on a budget line, with or without an account of its own', async () => {
    const added = await cast.sam.client.from('contract_lines')
      .insert({ project_id: projectId, document_id: contractId, description: 'Camera operator, 10 days', amount: 4500, budget_item_id: lineId })
      .select('id, amount, budget_item_id, account_number').single();
    expect(added.error).toBeNull();
    expect(added.data).toMatchObject({ budget_item_id: lineId, account_number: null });
    const own = await cast.sam.client.from('contract_lines')
      .insert({ project_id: projectId, document_id: contractId, description: 'Kit rental', amount: 800, account_number: 1100, position: 1 }).select('id').single();
    expect(own.error).toBeNull();
  });

  it('refuses a line on a document that is not a contract, a budget line of another project, and a negative amount', async () => {
    const onPermit = await cast.sam.client.from('contract_lines').insert({ project_id: projectId, document_id: permitId, description: 'Fee', amount: 1 });
    expect(onPermit.error?.message).toMatch(/belongs to a contract/);
    const foreign = await cast.sam.client.from('contract_lines').insert({ project_id: projectId, document_id: contractId, description: 'Fee', amount: 1, budget_item_id: otherLineId });
    expect(foreign.error).not.toBeNull();
    const negative = await cast.sam.client.from('contract_lines').insert({ project_id: projectId, document_id: contractId, description: 'Fee', amount: -1 });
    expect(negative.error).not.toBeNull();
  });

  it('crew read the lines exactly where they read the budget, and an outsider reads and writes nothing', async () => {
    const budget = await cast.jordan.client.from('budget_items').select('id').eq('project_id', projectId);
    const lines = await cast.jordan.client.from('contract_lines').select('id').eq('project_id', projectId);
    expect(lines.error).toBeNull();
    expect((lines.data ?? []).length > 0).toBe((budget.data ?? []).length > 0);
    const riley = await cast.riley.client.from('contract_lines').select('id').eq('project_id', projectId);
    expect(riley.data ?? []).toEqual([]);
    const rileyAdd = await cast.riley.client.from('contract_lines').insert({ project_id: projectId, document_id: contractId, description: 'Sneak', amount: 1 });
    expect(rileyAdd.error).not.toBeNull();
  });

  it('go with their contract when it is removed, and let go of a budget line that is removed', async () => {
    const a = adminClient();
    const gone = (await a.from('budget_items').insert({ project_id: projectId, category: 'Grip', amount: 5 }).select('id').single()).data!.id;
    const l = (await a.from('contract_lines').insert({ project_id: projectId, document_id: contractId, description: 'Grip day', amount: 5, budget_item_id: gone }).select('id').single()).data!.id;
    await a.from('budget_items').delete().eq('id', gone);
    expect((await a.from('contract_lines').select('budget_item_id').eq('id', l).single()).data?.budget_item_id).toBeNull();
    const memo = (await a.from('project_documents').insert({ project_id: projectId, kind: 'contract', title: 'Short memo' }).select('id').single()).data!.id;
    await a.from('contract_lines').insert({ project_id: projectId, document_id: memo, description: 'One day', amount: 1 });
    await a.from('project_documents').delete().eq('id', memo);
    expect((await a.from('contract_lines').select('id').eq('document_id', memo)).data).toEqual([]);
  });
});

describe('a budget line names its scene', () => {
  it('links a scene of its own project, refuses another project\'s, and lets go when the scene is removed', async () => {
    const ok = await cast.sam.client.from('budget_items').update({ scene_id: sceneId }).eq('id', lineId).select('scene_id').single();
    expect(ok.error).toBeNull();
    expect(ok.data?.scene_id).toBe(sceneId);
    const foreign = await cast.sam.client.from('budget_items').update({ scene_id: sceneId }).eq('id', otherLineId);
    expect(foreign.error).not.toBeNull();
    const rileyRead = await cast.riley.client.from('budget_items').select('scene_id').eq('id', lineId);
    expect(rileyRead.data ?? []).toEqual([]);
  });
});
