import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, grantCapability } from './support/project';

// Script branches (wishlist 4.12, 20261205000100): a branch is a script in the same place as its source; branching needs
// the right to work on the source, a branch never moves to another script, and it never crosses projects.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let sourceId: string;
let personalId: string;

const branch = (who: 'sam' | 'jordan' | 'riley', extra: object = {}) => ({
  title: 'Shooting Script (Jordan’s pass)', content: 'INT. ROOM - DAY', branch_of: sourceId, branch_base: 'INT. ROOM - DAY',
  project_id: projectId, created_by: cast[who].id, last_edited_by: cast[who].id, ...extra,
});

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Branches'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  sourceId = await createScript(cast, projectId, 'INT. ROOM - DAY');
  const other = await cast.sam.client.from('projects').insert({ title: 'Elsewhere', creator_id: cast.sam.id }).select('id').single();
  if (other.error) throw other.error;
  otherProjectId = other.data.id;
  personalId = await createScript(cast, null, 'A personal draft');
});
afterAll(async () => { await destroyCast(cast); });

describe('script branches', () => {
  it('the owner branches a project script, and the branch reads back its source and base', async () => {
    const ins = await cast.sam.client.from('scripts').insert(branch('sam')).select('id, branch_of, branch_base').single();
    expect(ins.error).toBeNull();
    expect(ins.data!.branch_of).toBe(sourceId);
    expect(ins.data!.branch_base).toBe('INT. ROOM - DAY');
  });

  it('crew on the project branch it too, and update the base after a merge', async () => {
    const ins = await cast.jordan.client.from('scripts').insert(branch('jordan')).select('id').single();
    expect(ins.error).toBeNull();
    const up = await cast.jordan.client.from('scripts').update({ branch_base: 'INT. ROOM - NIGHT' }).eq('id', ins.data!.id).select('branch_base').single();
    expect(up.error).toBeNull();
    expect(up.data!.branch_base).toBe('INT. ROOM - NIGHT');
  });

  it('an outsider cannot branch the project script, even into a personal script', async () => {
    expect((await cast.riley.client.from('scripts').insert(branch('riley'))).error).not.toBeNull();
    expect((await cast.riley.client.from('scripts').insert(branch('riley', { project_id: null }))).error).not.toBeNull();
  });

  it('nobody branches a script shared by link that is not theirs', async () => {
    const token = 'b'.repeat(32);
    expect((await cast.sam.client.from('scripts').update({ shared: true, share_token: token }).eq('id', personalId)).error).toBeNull();
    const res = await cast.riley.client.from('scripts').insert(branch('riley', { project_id: null, branch_of: personalId }));
    expect(res.error?.message).toMatch(/branch a script you work on/);
  });

  it('a branch is made in the same project as its source only', async () => {
    const res = await cast.sam.client.from('scripts').insert(branch('sam', { project_id: otherProjectId }));
    expect(res.error?.message).toMatch(/same project/);
  });

  it('a branch is detached, never moved to another script; a branch moved to another project stops being one', async () => {
    const ins = await cast.sam.client.from('scripts').insert(branch('sam')).select('id').single();
    const id = ins.data!.id;
    const other = await createScript(cast, projectId, 'Another');
    expect((await cast.sam.client.from('scripts').update({ branch_of: other }).eq('id', id)).error?.message).toMatch(/detached/);
    expect((await cast.sam.client.from('scripts').update({ branch_of: id }).eq('id', other)).error?.message).toMatch(/detached/);
    const moved = await cast.sam.client.from('scripts').update({ project_id: otherProjectId }).eq('id', id).select('branch_of, branch_base').single();
    expect(moved.error).toBeNull();
    expect(moved.data).toEqual({ branch_of: null, branch_base: null });
  });

  it('a source moved to another project leaves its branches there, detached', async () => {
    const src = await createScript(cast, projectId, 'Source to move');
    const ins = await cast.sam.client.from('scripts').insert(branch('sam', { branch_of: src })).select('id').single();
    expect(ins.error).toBeNull();
    expect((await cast.sam.client.from('scripts').update({ project_id: otherProjectId }).eq('id', src)).error).toBeNull();
    const after = await cast.sam.client.from('scripts').select('branch_of, branch_base, project_id').eq('id', ins.data!.id).single();
    expect(after.data).toEqual({ branch_of: null, branch_base: null, project_id: projectId });
  });

  it('deleting the source leaves its branches standing, detached', async () => {
    const src = await createScript(cast, projectId, 'Source to delete');
    const ins = await cast.sam.client.from('scripts').insert(branch('sam', { branch_of: src })).select('id').single();
    expect(ins.error).toBeNull();
    expect((await cast.sam.client.from('scripts').delete().eq('id', src)).error).toBeNull();
    const after = await cast.sam.client.from('scripts').select('branch_of').eq('id', ins.data!.id).single();
    expect(after.data!.branch_of).toBeNull();
  });
});
