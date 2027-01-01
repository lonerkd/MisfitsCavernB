import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import type { Json } from '@/lib/supabase/database.types';

// Client-approval gates. A format can name phases that cannot be left until, for
// every script sent for review, its latest sent version is approved by the client
// and confirmed by the team (and one has been sent). The block is in the database
// (a trigger on projects.status), so every path is covered: a plain update, the
// advance_phase gate, the projects board. Moving back is never blocked; a format
// with no gates behaves as before; the system (no signed-in person) is not a gate.
let cast: Cast;
let projectId: string;
let scriptA: string;
let scriptB: string;
const FORMAT = 'Gate test format';
const admin = () => adminClient();
const sam = () => cast.sam.client;
const guest = () => anonClient();

const status = async () => (await admin().from('projects').select('status').eq('id', projectId).single()).data!.status;
const move = (to: string) => sam().from('projects').update({ status: to }).eq('id', projectId);
async function sendVersion(script: string) {
  const v = await sam().from('item_versions').insert({ project_id: projectId, script_id: script, label: 'Round' }).select('id').single();
  expect(v.error).toBeNull();
  expect((await sam().from('item_versions').update({ status: 'sent' }).eq('id', v.data!.id)).error).toBeNull();
  return v.data!.id as string;
}
async function approveAndConfirm(versionId: string) {
  const link = (await sam().from('review_links').insert({ project_id: projectId, version_ids: [versionId] }).select('token').single()).data!;
  expect((await guest().rpc('decide_review', { p_token: link.token, p_version: versionId, p_decision: 'approved', p_name: 'Casey' })).data).toBe(true);
  expect((await sam().from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', versionId)).error).toBeNull();
}

beforeAll(async () => {
  cast = await createCast();
  await admin().from('project_formats').delete().eq('name', FORMAT);
  expect((await admin().from('project_formats').insert({ name: FORMAT, approval_gates: ['development'], position: 99 })).error).toBeNull();
  ({ projectId } = await createCrewedProject(cast, 'Gated project'));
  await admin().from('projects').update({ project_type: FORMAT }).eq('id', projectId);
  scriptA = await createScript(cast, projectId, 'INT. A - DAY');
  scriptB = await createScript(cast, projectId, 'INT. B - DAY');
});
afterAll(async () => {
  await admin().from('projects').delete().eq('id', projectId);
  await admin().from('project_formats').delete().eq('name', FORMAT);
  await destroyCast(cast);
});

describe('the format', () => {
  it('only accepts known phases, never the last one', async () => {
    expect((await admin().from('project_formats').insert({ name: 'Bad gate', approval_gates: ['delivery'], position: 98 })).error).not.toBeNull();
    expect((await admin().from('project_formats').insert({ name: 'Bad gate', approval_gates: ['nonsense'], position: 98 })).error).not.toBeNull();
  });
  it('the shipped advertising and copy formats gate the concept & copy phase', async () => {
    const rows = (await admin().from('project_formats').select('name, approval_gates, skip_phases').in('name', ['Advertising', 'Copywriting'])).data!;
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.approval_gates).toEqual(['pre-production']);
    expect(rows.find((r) => r.name === 'Copywriting')!.skip_phases).toEqual(['production', 'post-production']);
  });
  it('existing formats have no gates', async () => {
    const all = (await admin().from('project_formats').select('name, approval_gates').neq('name', FORMAT)).data!;
    const gated = all.filter((r) => r.approval_gates.length > 0).map((r) => r.name).sort();
    expect(gated).toEqual(['Advertising', 'Copywriting']);
  });
});

describe('leaving a gated phase', () => {
  it('is refused when nothing has been sent to the client', async () => {
    const res = await move('pre-production');
    expect(res.error?.message).toMatch(/client has not approved/);
    expect(await status()).toBe('concept');
  });

  it('is refused while a sent version is undecided, and while an approval is unconfirmed', async () => {
    const a = await sendVersion(scriptA);
    expect((await move('pre-production')).error).not.toBeNull();
    // the client approves but the team has not confirmed yet
    const link = (await sam().from('review_links').insert({ project_id: projectId, version_ids: [a] }).select('token').single()).data!;
    await guest().rpc('decide_review', { p_token: link.token, p_version: a, p_decision: 'approved', p_name: 'Casey' });
    expect((await move('pre-production')).error).not.toBeNull();
    expect(await status()).toBe('concept');
    // confirmed: this script is fine
    await sam().from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', a);
  });

  it('every sent script must be approved: a second one blocks until it is', async () => {
    const b = await sendVersion(scriptB);
    expect((await move('pre-production')).error).not.toBeNull();
    await approveAndConfirm(b);
    expect((await move('pre-production')).error).toBeNull();
    expect(await status()).toBe('pre-production');
  });

  it('a newer sent version re-opens the question; moving back is never blocked', async () => {
    expect((await move('concept')).error).toBeNull();
    const a2 = await sendVersion(scriptA);
    expect((await move('pre-production')).error).not.toBeNull();
    await approveAndConfirm(a2);
    expect((await move('pre-production')).error).toBeNull();
  });

  it('cannot be skipped by jumping past the gated phase', async () => {
    expect((await move('concept')).error).toBeNull();
    const a3 = await sendVersion(scriptA);
    expect((await move('production')).error).not.toBeNull();
    await approveAndConfirm(a3);
    expect((await move('production')).error).toBeNull();
    expect((await move('concept')).error).toBeNull();
  });

  it('is refused through advance_phase too, with nothing archived', async () => {
    await sendVersion(scriptB); // undecided again
    const res = await sam().rpc('advance_phase', { p_project: projectId, p_to: 'pre-production', p_default: 'archive', p_exceptions: [] });
    expect(res.error?.message).toMatch(/client has not approved/);
    expect(await status()).toBe('concept');
  });

  it('an unrecognised status is no way round it: it counts as the earliest phase', async () => {
    expect((await move('zz-not-a-phase')).error).toBeNull(); // sideways/back is free
    expect((await move('post-production')).error).not.toBeNull(); // forward from "earliest" meets every gate
    expect((await move('concept')).error).toBeNull();
    expect(await status()).toBe('concept');
  });

  it('only gates the phases the format names: a later phase can be left freely', async () => {
    await admin().from('projects').update({ status: 'pre-production' }).eq('id', projectId); // system update: not a person
    expect((await move('production')).error).toBeNull(); // leaving pre-production is not gated here
    await admin().from('projects').update({ status: 'concept' }).eq('id', projectId);
  });
});

describe('who is and is not gated', () => {
  it('a project in a format with no gates is unaffected', async () => {
    await admin().from('projects').update({ project_type: 'Feature' }).eq('id', projectId);
    expect((await move('pre-production')).error).toBeNull();
    expect((await move('concept')).error).toBeNull();
    await admin().from('projects').update({ project_type: FORMAT }).eq('id', projectId);
  });

  it('the system (no signed-in person) is not a gate', async () => {
    expect((await admin().from('projects').update({ status: 'pre-production' }).eq('id', projectId)).error).toBeNull();
    await admin().from('projects').update({ status: 'concept' }).eq('id', projectId);
  });

  it('Riley still cannot move the phase at all', async () => {
    await cast.riley.client.from('projects').update({ status: 'pre-production' }).eq('id', projectId);
    expect(await status()).toBe('concept');
  });
});

// Companion formats (settings.packs, Project OS slice 4): their gates apply as well as the main format's, in the database
// as in the UI, and each pack's gate asks for its own work (owner left the call to Claude, 2026-12-12): Advertising's
// is its deliverables, any other pack's the scripts in its own script format; the main format also keeps every script no
// companion claims. The main format here (Feature) has no gates; the companion Advertising gates pre-production.
describe('companion formats', () => {
  let pid: string;
  let script: string;
  const st = async () => (await admin().from('projects').select('status').eq('id', pid).single()).data!.status;
  const go = (to: string) => sam().from('projects').update({ status: to }).eq('id', pid);
  const setPacks = async (packs: Json) => {
    expect((await admin().from('projects').update({ settings: { packs } }).eq('id', pid)).error).toBeNull();
  };
  async function sendAndApprove(scriptId: string, approve = true) {
    const v = await sam().from('item_versions').insert({ project_id: pid, script_id: scriptId, label: 'Round' }).select('id').single();
    expect(v.error).toBeNull();
    expect((await sam().from('item_versions').update({ status: 'sent' }).eq('id', v.data!.id)).error).toBeNull();
    if (!approve) return v.data!.id as string;
    const link = (await sam().from('review_links').insert({ project_id: pid, version_ids: [v.data!.id] }).select('token').single()).data!;
    expect((await guest().rpc('decide_review', { p_token: link.token, p_version: v.data!.id, p_decision: 'approved', p_name: 'Casey' })).data).toBe(true);
    expect((await sam().from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', v.data!.id)).error).toBeNull();
    return v.data!.id as string;
  }
  async function newScript(format: string) {
    const id = await createScript(cast, pid, 'INT. D - DAY');
    expect((await admin().from('scripts').update({ format }).eq('id', id)).error).toBeNull();
    return id;
  }
  beforeAll(async () => {
    ({ projectId: pid } = await createCrewedProject(cast, 'Companion gated project'));
    await admin().from('projects').update({ project_type: 'Feature', status: 'pre-production' }).eq('id', pid);
    script = await createScript(cast, pid, 'INT. C - DAY');
  });
  afterAll(async () => {
    await admin().from('projects').delete().eq('id', pid);
  });

  it("a companion's gate asks for its own work: the feature's approved script does not pass Advertising's", async () => {
    await setPacks(['Advertising']);
    expect((await go('production')).error?.message).toMatch(/client has not approved the Advertising work/);
    expect(await st()).toBe('pre-production');
    // the screenplay is the main format's work: approving it passes nothing for the ads
    await sendAndApprove(script);
    expect((await go('production')).error?.message).toMatch(/Advertising/);
    // the ads' own work: a deliverable, sent and undecided, then approved and confirmed
    const copy = await newScript('copy');
    expect((await sam().from('deliverables').insert({ project_id: pid, script_id: copy, title: '30s spot', kind: 'spot_30' })).error).toBeNull();
    const v = await sendAndApprove(copy, false);
    expect((await go('production')).error).not.toBeNull();
    const link = (await sam().from('review_links').insert({ project_id: pid, version_ids: [v] }).select('token').single()).data!;
    expect((await guest().rpc('decide_review', { p_token: link.token, p_version: v, p_decision: 'approved', p_name: 'Casey' })).data).toBe(true);
    expect((await sam().from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', v)).error).toBeNull();
    expect((await go('production')).error).toBeNull();
    expect(await st()).toBe('production');
  });

  it('with no companions the same move passes at once', async () => {
    await admin().from('projects').update({ status: 'pre-production' }).eq('id', pid);
    await admin().from('item_versions').delete().eq('project_id', pid);
    await setPacks([]);
    expect((await go('production')).error).toBeNull();
    await admin().from('projects').update({ status: 'pre-production' }).eq('id', pid);
  });

  it('a name in packs that is not a format is ignored, as is a packs value that is not a list', async () => {
    await setPacks(['No such format']);
    expect((await go('production')).error).toBeNull();
    await admin().from('projects').update({ status: 'pre-production' }).eq('id', pid);
    await setPacks('Advertising');
    expect((await go('production')).error).toBeNull();
  });

  it("the main format's gate reads its own scripts: a companion's unapproved script does not hold it back", async () => {
    // a gated main format with a Podcast companion (podcast scripts are the podcast's work, not the main gate's)
    await admin().from('projects').update({ project_type: FORMAT, status: 'concept' }).eq('id', pid);
    await admin().from('item_versions').delete().eq('project_id', pid);
    await setPacks(['Podcast']);
    expect((await go('pre-production')).error?.message).toMatch(/client has not approved this yet/);
    const episode = await newScript('podcast');
    await sendAndApprove(episode, false); // sent and undecided: the podcast has no gate, so it is not asked about
    expect((await go('pre-production')).error).not.toBeNull(); // the main format's own work has not been sent
    await sendAndApprove(script);
    expect((await go('pre-production')).error).toBeNull();
    expect(await st()).toBe('pre-production');
    // without the companion, the podcast script is the main format's again, and its open version blocks
    await admin().from('projects').update({ status: 'concept' }).eq('id', pid);
    await setPacks([]);
    expect((await go('pre-production')).error).not.toBeNull();
  });
});

// A pack that declares its kinds in project_formats.kinds gates on those things too (2027-01-01): the latest sent
// version of every thing of a declared kind must be approved and confirmed, as for a script; a thing of an
// undeclared kind neither blocks nor passes; a newer sent version reopens the question.
describe("things of a pack's declared kinds", () => {
  const KINDS_FORMAT = 'Kinds gate format';
  let pid = '';
  let track = '';
  const st = async () => (await admin().from('projects').select('status').eq('id', pid).single()).data!.status;
  const go = (to: string) => sam().from('projects').update({ status: to }).eq('id', pid);
  const sendThing = async (entityId: string) => {
    const v = await sam().from('item_versions').insert({ project_id: pid, entity_id: entityId, label: 'Round' }).select('id').single();
    expect(v.error).toBeNull();
    expect((await sam().from('item_versions').update({ status: 'sent' }).eq('id', v.data!.id)).error).toBeNull();
    return v.data!.id as string;
  };
  const confirmThing = async (versionId: string) => {
    const link = (await sam().from('review_links').insert({ project_id: pid, version_ids: [versionId] }).select('token').single()).data!;
    expect((await guest().rpc('decide_review', { p_token: link.token, p_version: versionId, p_decision: 'approved', p_name: 'Casey' })).data).toBe(true);
    expect((await sam().from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', versionId)).error).toBeNull();
  };
  beforeAll(async () => {
    await admin().from('project_formats').delete().eq('name', KINDS_FORMAT);
    const kinds = [{ kind: 'track', label: 'Track', plural: 'Tracks', fields: [] }];
    expect((await admin().from('project_formats').insert({ name: KINDS_FORMAT, approval_gates: ['development'], position: 97, kinds })).error).toBeNull();
    ({ projectId: pid } = await createCrewedProject(cast, 'Kinds gated project'));
    expect((await admin().from('projects').update({ project_type: KINDS_FORMAT, status: 'concept' }).eq('id', pid)).error).toBeNull();
    track = (await sam().from('project_items').insert({ project_id: pid, kind: 'track', label: 'Night drive', fields: {} }).select('id').single()).data!.id as string;
  });
  afterAll(async () => {
    if (pid) await admin().from('projects').delete().eq('id', pid);
    await admin().from('project_formats').delete().eq('name', KINDS_FORMAT);
  });

  it('is refused while a thing of a declared kind has an unapproved sent version', async () => {
    const v = await sendThing(track);
    expect((await go('pre-production')).error?.message).toMatch(/client has not approved this yet/);
    expect(await st()).toBe('concept');
    await confirmThing(v);
    expect((await go('pre-production')).error).toBeNull();
    expect(await st()).toBe('pre-production');
  });

  it('a thing of an undeclared kind neither blocks nor passes the gate', async () => {
    expect((await admin().from('projects').update({ status: 'concept' }).eq('id', pid)).error).toBeNull();
    const idea = (await sam().from('project_items').insert({ project_id: pid, kind: 'idea', label: 'A loose thought', fields: {} }).select('id').single()).data!.id as string;
    await sendThing(idea);
    expect((await go('pre-production')).error).toBeNull();
  });

  it('a newer sent version of the thing reopens the question', async () => {
    expect((await admin().from('projects').update({ status: 'concept' }).eq('id', pid)).error).toBeNull();
    await sendThing(track);
    expect((await go('pre-production')).error?.message).toMatch(/client has not approved this yet/);
  });
});
