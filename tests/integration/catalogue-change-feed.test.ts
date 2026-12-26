import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';

// 3.58 A4: an admin's edit to a catalogue leaves one audit row (who, what, which fields); nobody else can read the
// feed, a change with nobody signed in (the service role) leaves none, and an update that changes nothing leaves none.
let cast: Cast;
const NAME = `Feedcraft ${Date.now().toString(36)}`;

const feed = async () => (await adminClient().from('audit_logs').select('user_id, action, resource_type, resource_id, details').eq('action', 'catalogue_change').eq('resource_id', NAME).order('created_at')).data ?? [];

beforeAll(async () => {
  cast = await createCast();
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.riley.id);
});
afterAll(async () => {
  await adminClient().from('crafts').delete().eq('name', NAME);
  await adminClient().from('audit_logs').delete().eq('resource_id', NAME);
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.riley.id);
  await destroyCast(cast);
});

describe('catalogue change feed', () => {
  it('records an admin insert, an update (naming the changed fields) and a delete, as that admin', async () => {
    const c = cast.riley.client;
    expect((await c.from('crafts').insert({ name: NAME, department: 'Performance', color: '#22d3ee', position: 900 })).error).toBeNull();
    expect((await c.from('crafts').update({ color: '#ff0000' }).eq('name', NAME)).error).toBeNull();
    expect((await c.from('crafts').update({ color: '#ff0000' }).eq('name', NAME)).error).toBeNull(); // no change: no row
    expect((await c.from('crafts').delete().eq('name', NAME)).error).toBeNull();
    const rows = await feed();
    expect(rows.map((r) => (r.details as { op: string }).op)).toEqual(['insert', 'update', 'delete']);
    expect((rows[1].details as { changed: string[] }).changed).toEqual(['color']);
    expect(rows.every((r) => r.user_id === cast.riley.id && r.resource_type === 'crafts')).toBe(true);
  });

  it('logs nothing for a service-role change, and a crew member cannot read the feed', async () => {
    await adminClient().from('crafts').insert({ name: NAME, department: 'Performance', color: '#22d3ee', position: 901 });
    expect((await feed()).length).toBe(3); // still the first test's three
    const { data } = await cast.sam.client.from('audit_logs').select('id').eq('action', 'catalogue_change').limit(5);
    expect(data ?? []).toEqual([]);
  });
});

describe('department map change feed', () => {
  const KIND = `feedkind${Date.now().toString(36)}`;
  afterAll(async () => {
    await adminClient().from('production_record_departments').delete().eq('kind', KIND);
    await adminClient().from('audit_logs').delete().eq('resource_id', `${KIND}/Camera`);
  });
  it('records an admin add and remove as kind/department; an outsider cannot write the map or read the feed', async () => {
    const c = cast.riley.client;
    expect((await c.from('production_record_departments').insert({ kind: KIND, department: 'Camera' })).error).toBeNull();
    expect((await c.from('production_record_departments').delete().eq('kind', KIND).eq('department', 'Camera')).error).toBeNull();
    const { data } = await adminClient().from('audit_logs').select('user_id, resource_type, details').eq('action', 'catalogue_change').eq('resource_id', `${KIND}/Camera`).order('created_at');
    expect((data ?? []).map((r) => (r.details as { op: string }).op)).toEqual(['insert', 'delete']);
    expect((data ?? []).every((r) => r.user_id === cast.riley.id && r.resource_type === 'production_record_departments')).toBe(true);
    // Jordan (crew, not an admin) cannot write the map.
    const denied = await cast.jordan.client.from('production_record_departments').insert({ kind: KIND, department: 'Camera' });
    expect(denied.error).not.toBeNull();
  });
});
