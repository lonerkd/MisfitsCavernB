import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The brain's memory (migration 20261203000300, Global Brain layer 2) as personas. A brain decision is one person's call
// about one need on one project — dismissed, approved or deferred, with an optional reason. The memory is personal: Sam's
// dismissal of a need never shows to Jordan, and Jordan's never shows to Sam; each reads, changes and clears only their
// own rows, and only on a project they can open. Riley is an outsider: no reads, no writes, no leaks.
let cast: Cast;
let projectId: string;
const NEED = 'scenes:cast';

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Brain decisions'));
});
afterAll(async () => { await destroyCast(cast); });

describe('brain decisions (layer 2 memory)', () => {
  it('a person records a decision about a need and reads it back; nobody else on the project sees it', async () => {
    const put = await cast.sam.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: NEED, user_id: cast.sam.id, decision: 'dismissed', reason: 'Casting opens next week' });
    expect(put.error).toBeNull();

    const mine = await cast.sam.client.from('brain_decisions').select('need_id, decision, reason').eq('project_id', projectId);
    expect(mine.error).toBeNull();
    expect(mine.data).toEqual([{ need_id: NEED, decision: 'dismissed', reason: 'Casting opens next week' }]);

    // Jordan is crew on this very project — Sam's memory is still not his to read.
    const jordanSees = await cast.jordan.client.from('brain_decisions').select('need_id').eq('project_id', projectId);
    expect(jordanSees.error).toBeNull();
    expect(jordanSees.data).toEqual([]);
  });

  it('two people can hold different calls about the same need, each seeing only their own', async () => {
    const put = await cast.jordan.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: NEED, user_id: cast.jordan.id, decision: 'deferred' });
    expect(put.error).toBeNull();

    const jordanSees = await cast.jordan.client.from('brain_decisions').select('need_id, decision').eq('project_id', projectId);
    expect(jordanSees.data).toEqual([{ need_id: NEED, decision: 'deferred' }]);
    const samSees = await cast.sam.client.from('brain_decisions').select('need_id, decision').eq('project_id', projectId);
    expect(samSees.data).toEqual([{ need_id: NEED, decision: 'dismissed' }]);
  });

  it('re-deciding replaces the call in place, and clearing it (the undo) removes only your own', async () => {
    const change = await cast.sam.client.from('brain_decisions')
      .upsert({ project_id: projectId, need_id: NEED, user_id: cast.sam.id, decision: 'approved', reason: null }, { onConflict: 'project_id,need_id,user_id' });
    expect(change.error).toBeNull();
    const after = await cast.sam.client.from('brain_decisions').select('decision, reason').eq('project_id', projectId).eq('need_id', NEED).single();
    expect(after.data).toEqual({ decision: 'approved', reason: null });

    // Sam cannot clear Jordan's row, however he asks.
    await cast.sam.client.from('brain_decisions').delete().eq('project_id', projectId).eq('need_id', NEED).eq('user_id', cast.jordan.id);
    const jordanStill = await cast.jordan.client.from('brain_decisions').select('decision').eq('project_id', projectId).eq('need_id', NEED).single();
    expect(jordanStill.data).toEqual({ decision: 'deferred' });

    const clear = await cast.sam.client.from('brain_decisions').delete().eq('project_id', projectId).eq('need_id', NEED).eq('user_id', cast.sam.id);
    expect(clear.error).toBeNull();
    const gone = await cast.sam.client.from('brain_decisions').select('need_id').eq('project_id', projectId);
    expect(gone.data).toEqual([]);
  });

  it('a decision is only ever your own: writing as someone else is refused, and kinds are checked', async () => {
    const spoof = await cast.jordan.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: 'budget:approve', user_id: cast.sam.id, decision: 'dismissed' });
    expect(spoof.error).not.toBeNull();
    const badKind = await cast.sam.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: 'budget:approve', user_id: cast.sam.id, decision: 'ignored' });
    expect(badKind.error).not.toBeNull();
    const longReason = await cast.sam.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: 'budget:approve', user_id: cast.sam.id, decision: 'dismissed', reason: 'x'.repeat(501) });
    expect(longReason.error).not.toBeNull();
  });

  it('an outsider reads nothing and writes nothing (P0 guard)', async () => {
    const read = await cast.riley.client.from('brain_decisions').select('need_id').eq('project_id', projectId);
    expect(read.data).toEqual([]);
    const write = await cast.riley.client.from('brain_decisions')
      .insert({ project_id: projectId, need_id: NEED, user_id: cast.riley.id, decision: 'dismissed' });
    expect(write.error).not.toBeNull();
    // And nothing of Jordan's leaked or changed along the way.
    const jordanStill = await cast.jordan.client.from('brain_decisions').select('decision').eq('project_id', projectId).eq('need_id', NEED).single();
    expect(jordanStill.data).toEqual({ decision: 'deferred' });
  });
});
