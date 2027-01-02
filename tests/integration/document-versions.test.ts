import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Document versions (3.91): everyone who can read a document sees its versions and which one is approved; adding or
// removing needs paperwork.write (the document's own gate); approving is the project creator's alone; one approved
// version at a time; the number and the approver are never the client's to set; an outsider sees nothing.
// Sam owns the project and holds paperwork.write through the project (creator); Jordan is made an accountant-style
// paperwork holder (craft Production accountant, confirmed); Riley is outside.
let cast: Cast;
let projectId: string;
let documentId: string;
let dana: Persona;
const admin = adminClient();

beforeAll(async () => {
  cast = await createCast();
  dana = await (await import('./support/personas')).createPersona('docviewer');
  ({ projectId } = await createCrewedProject(cast, 'Document versions'));
  await admin.from('project_crew').update({ craft: 'Production accountant' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  await admin.from('project_crew').insert({ project_id: projectId, user_id: dana.id, role: 'viewer', status: 'confirmed' });
  const d = await cast.sam.client.from('project_documents').insert({ project_id: projectId, title: 'Insurance certificate', kind: 'permit', person_id: dana.id }).select('id').single();
  expect(d.error).toBeNull();
  documentId = d.data!.id;
}, 60_000);
afterAll(async () => { await destroyCast({ ...cast, dana }); });

const add = (client: typeof cast.sam.client, label: string, extra: Record<string, unknown> = {}) =>
  client.from('document_versions').insert({ document_id: documentId, label, external_url: `https://example.com/${label}`, ...extra }).select('id, version_no, approved_at, approved_by').single();

describe('document versions', () => {
  let v1 = '';
  let v2 = '';

  it('the owner adds versions and the database numbers them', async () => {
    const a = await add(cast.sam.client, 'rough');
    const b = await add(cast.sam.client, 'final');
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    expect([a.data!.version_no, b.data!.version_no]).toEqual([1, 2]);
    expect(a.data!.approved_at).toBeNull();
    v1 = a.data!.id; v2 = b.data!.id;
  });

  it('a client cannot choose the number or arrive approved', async () => {
    const r = await add(cast.sam.client, 'forged', { version_no: 99 });
    expect(r.error).not.toBeNull();
    const s = await add(cast.sam.client, 'sneaky', { approved_at: new Date().toISOString() });
    expect(s.error).not.toBeNull();
  });

  it('the owner approves one, and approving a second needs the first withdrawn', async () => {
    const ok = await cast.sam.client.from('document_versions').update({ approved_at: new Date().toISOString() }).eq('id', v1).select('approved_by').single();
    expect(ok.error).toBeNull();
    expect(ok.data!.approved_by).toBe(cast.sam.id);
    expect((await cast.sam.client.from('document_versions').update({ approved_at: new Date().toISOString() }).eq('id', v2)).error).not.toBeNull();
    const withdraw = await cast.sam.client.from('document_versions').update({ approved_at: null }).eq('id', v1).select('approved_by').single();
    expect(withdraw.error).toBeNull();
    expect(withdraw.data!.approved_by).toBeNull();
    expect((await cast.sam.client.from('document_versions').update({ approved_at: new Date().toISOString() }).eq('id', v2)).error).toBeNull();
  });

  it('paperwork.write adds and removes, but only the owner approves', async () => {
    const mine = await add(cast.jordan.client, 'accountant-added');
    expect(mine.error).toBeNull();
    expect(mine.data!.approved_at).toBeNull();
    const self = await cast.jordan.client.from('document_versions').update({ approved_at: new Date().toISOString() }).eq('id', mine.data!.id).select('id');
    expect(self.data ?? []).toHaveLength(0);
    const withdraw = await cast.jordan.client.from('document_versions').update({ approved_at: null }).eq('id', v2).select('id');
    expect(withdraw.data ?? []).toHaveLength(0);
    expect((await cast.jordan.client.from('document_versions').delete().eq('id', mine.data!.id).select('id')).data).toHaveLength(1);
  });

  it('the named viewer reads by the document link but changes and approves nothing', async () => {
    const read = await dana.client.from('document_versions').select('id, approved_at').eq('document_id', documentId);
    expect(read.error).toBeNull();
    expect(read.data).toHaveLength(2);
    expect(read.data!.find((v) => v.id === v2)!.approved_at).not.toBeNull();
    expect((await add(dana.client, 'viewer-added')).error).not.toBeNull();
    const w = await dana.client.from('document_versions').update({ approved_at: null }).eq('id', v2).select('id');
    expect(w.data ?? []).toHaveLength(0);
    const d = await dana.client.from('document_versions').delete().eq('id', v1).select('id');
    expect(d.data ?? []).toHaveLength(0);
  });

  it('an outsider sees nothing and can add nothing; anon too', async () => {
    expect((await cast.riley.client.from('document_versions').select('id').eq('document_id', documentId)).data ?? []).toEqual([]);
    expect((await add(cast.riley.client, 'outsider')).error).not.toBeNull();
    expect((await anonClient().from('document_versions').select('id').eq('document_id', documentId)).data ?? []).toEqual([]);
    expect((await anonClient().from('document_versions').insert({ document_id: documentId, label: 'anon' })).error).not.toBeNull();
  });

  it('the owner removes a version', async () => {
    const d = await cast.sam.client.from('document_versions').delete().eq('id', v1).select('id');
    expect(d.data).toHaveLength(1);
    expect((await admin.from('document_versions').select('id').eq('document_id', documentId)).data).toHaveLength(1);
  });
});
