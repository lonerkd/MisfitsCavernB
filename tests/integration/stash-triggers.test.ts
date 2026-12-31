import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, grantCapability } from './support/project';

// Snippet triggers (wishlist 4.7, 20261205000300): anyone who works on the script names a stash item's trigger; the
// trigger is the only thing an update may change; two snippets of one script never share one; an outsider can do none of it.
let cast: Cast;
let scriptId: string;
let itemId: string;
let secondId: string;

beforeAll(async () => {
  cast = await createCast();
  const { projectId } = await createCrewedProject(cast, 'Snippets');
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY');
  const a = await cast.sam.client.from('script_stash').insert({ script_id: scriptId, text: 'MAYA\nNot again.' }).select('id').single();
  const b = await cast.sam.client.from('script_stash').insert({ script_id: scriptId, text: 'The lights flicker.' }).select('id').single();
  if (a.error || b.error) throw a.error ?? b.error;
  itemId = a.data.id;
  secondId = b.data.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('stash triggers', () => {
  it('the owner names a trigger and it reads back', async () => {
    const up = await cast.sam.client.from('script_stash').update({ trigger: 'again' }).eq('id', itemId).select('trigger').single();
    expect(up.error).toBeNull();
    expect(up.data!.trigger).toBe('again');
  });

  it('crew on the project rename it, and clear it', async () => {
    const up = await cast.jordan.client.from('script_stash').update({ trigger: 'maya' }).eq('id', itemId).select('trigger').single();
    expect(up.error).toBeNull();
    expect(up.data!.trigger).toBe('maya');
    const clear = await cast.jordan.client.from('script_stash').update({ trigger: null }).eq('id', itemId).select('trigger').single();
    expect(clear.error).toBeNull();
    expect(clear.data!.trigger).toBeNull();
    const back = await cast.jordan.client.from('script_stash').update({ trigger: 'maya' }).eq('id', itemId).select('trigger').single();
    expect(back.data!.trigger).toBe('maya');
  });

  it('two snippets of one script cannot share a trigger, and a trigger is one short lowercase word', async () => {
    const dup = await cast.sam.client.from('script_stash').update({ trigger: 'maya' }).eq('id', secondId);
    expect(dup.error?.code).toBe('23505');
    const bad = await cast.sam.client.from('script_stash').update({ trigger: 'Two Words' }).eq('id', secondId);
    expect(bad.error?.code).toBe('23514');
  });

  it('the snippet’s words cannot be rewritten through an update', async () => {
    const up = await cast.sam.client.from('script_stash').update({ text: 'Rewritten.' }).eq('id', itemId);
    expect(up.error).not.toBeNull();
    const read = await cast.sam.client.from('script_stash').select('text').eq('id', itemId).single();
    expect(read.data!.text).toBe('MAYA\nNot again.');
  });

  it('an outsider sees no stash and changes no trigger', async () => {
    const read = await cast.riley.client.from('script_stash').select('id').eq('script_id', scriptId);
    expect(read.data).toEqual([]);
    const up = await cast.riley.client.from('script_stash').update({ trigger: 'mine' }).eq('id', itemId).select('id');
    expect(up.error).toBeNull();
    expect(up.data).toEqual([]);
    const still = await cast.sam.client.from('script_stash').select('trigger').eq('id', itemId).single();
    expect(still.data!.trigger).toBe('maya');
  });
});
