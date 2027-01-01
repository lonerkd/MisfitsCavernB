import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// Script version history (4.12): only people who can write the script read, add or prune it (Sam the owner yes; Jordan as read-only
// crew no; Riley the outsider no). An autosave equal to the newest version is skipped; the newest 50 autosaves are kept and a
// named version is never pruned; a saved text cannot be changed.
let cast: Cast;
let projectId: string;
let scriptId: string;
const sam = () => cast.sam.client;
const save = (client: Cast['sam']['client'], content: string, label?: string) => client.rpc('save_script_version', { p_script: scriptId, p_content: content, ...(label ? { p_label: label } : {}) });
const count = async (kind?: string) => {
  const q = adminClient().from('script_versions').select('id', { count: 'exact', head: true }).eq('script_id', scriptId);
  return (kind ? await q.eq('kind', kind) : await q).count;
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'History project'));
  scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY');
  await adminClient().from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
}, 60_000);
afterAll(async () => { await destroyCast(cast); });

describe('script versions', () => {
  it('a writer saves, an unchanged autosave is skipped, a label makes a named version', async () => {
    const a = await save(sam(), 'one');
    expect(a.error).toBeNull();
    expect(a.data).toBeTruthy();
    expect((await save(sam(), 'one')).data).toBeNull();
    const n = await save(sam(), 'one', '  First draft  ');
    expect(n.error).toBeNull();
    const row = (await sam().from('script_versions').select('kind, label, project_id, created_by').eq('id', n.data as string).single()).data;
    expect(row).toEqual({ kind: 'named', label: 'First draft', project_id: projectId, created_by: cast.sam.id });
    expect(await count()).toBe(2);
  });

  it('read-only crew and outsiders see nothing and cannot add', async () => {
    for (const who of ['jordan', 'riley'] as const) {
      const c = cast[who].client;
      expect((await c.from('script_versions').select('id').eq('script_id', scriptId)).data).toEqual([]);
      expect((await save(c, 'intruder')).error).not.toBeNull();
      expect((await c.from('script_versions').insert({ script_id: scriptId, kind: 'autosave', content: 'x' })).error).not.toBeNull();
    }
    expect(await count()).toBe(2);
  });

  it('a saved text cannot be changed, and project and author are not the client\'s to send', async () => {
    const id = (await sam().from('script_versions').select('id').eq('script_id', scriptId).eq('kind', 'autosave').single()).data!.id;
    await sam().from('script_versions').update({ content: 'rewritten' }).eq('id', id);
    expect((await sam().from('script_versions').select('content').eq('id', id).single()).data!.content).toBe('one');
    const forged = await sam().from('script_versions').insert({ script_id: scriptId, kind: 'autosave', content: 'z', project_id: cast.sam.id } as never);
    expect(forged.error).not.toBeNull();
  });

  it('keeps the newest 50 autosaves and never prunes a named version', async () => {
    for (let i = 0; i < 55; i++) expect((await save(sam(), `text ${i}`)).error).toBeNull();
    expect(await count('autosave')).toBe(50);
    expect(await count('named')).toBe(1);
    const newest = (await sam().from('script_versions').select('content').eq('script_id', scriptId).eq('kind', 'autosave').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(1).single()).data!.content;
    expect(newest).toBe('text 54');
  }, 120_000);
});
