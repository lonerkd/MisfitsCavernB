import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// A performer sends their own self-tape (4.15). Sam owns; Cleo is a contributor Casting director (casting.read and casting.decide);
// Jordan is a Production designer (neither); Riley and Dana are signed-in outsiders who hold a link; anon holds nothing.
let cast: Cast;
let cleo: Persona;
let dana: Persona;
let projectId: string;
let token = '';
let requestId = '';

const requests = (c: Persona['client']) => c.from('casting_tape_requests');
const subs = (c: Persona['client']) => c.from('casting_tape_submissions');
const get = (c: Persona['client'], t = token) => c.rpc('get_casting_tape_request', { p_token: t });
const send = (c: Persona['client'], over: Record<string, unknown> = {}, t = token) =>
  c.rpc('submit_casting_tape', { p_token: t, p_name: 'Riley R', p_url: 'https://vimeo.com/123', p_note: 'Take two', ...over });

beforeAll(async () => {
  cast = await createCast();
  cleo = await createPersona('cleo');
  dana = await createPersona('dana');
  ({ projectId } = await createCrewedProject(cast, 'Tape requests'));
  await adminClient().from('project_crew').insert({ project_id: projectId, user_id: cleo.id, role: 'contributor', craft: 'Casting director', status: 'confirmed' });
});
afterAll(async () => { await destroyCast({ ...cast, cleo, dana }); });

describe('self-tape request links', () => {
  it('the casting team makes a link; a person without Decide casting cannot, or read any', async () => {
    const made = await requests(cleo.client).insert({ project_id: projectId, character_name: 'MAYA' }).select('id, token').single();
    expect(made.error).toBeNull();
    token = made.data!.token;
    requestId = made.data!.id;
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect((await requests(cast.jordan.client).insert({ project_id: projectId, character_name: 'MAYA' })).error).not.toBeNull();
    for (const c of [cast.jordan.client, cast.riley.client, anonClient()]) {
      expect((await requests(c).select('token').eq('project_id', projectId)).data ?? []).toEqual([]);
    }
    expect((await requests(cast.sam.client).select('id').eq('project_id', projectId)).data).toHaveLength(1);
  });
  it('the token and the project cannot be set or changed by the caller', async () => {
    expect((await requests(cleo.client).insert({ project_id: projectId, character_name: 'REX', token: 'x'.repeat(40) } as never)).error).not.toBeNull();
    expect((await requests(cleo.client).update({ token: 'y'.repeat(40) } as never).eq('id', requestId)).error).not.toBeNull();
  });
});

describe('what a performer sees at a link', () => {
  it('a signed-in outsider reads the role and the title and nothing else; anon is refused', async () => {
    const { data, error } = await get(cast.riley.client);
    expect(error).toBeNull();
    expect(data).toMatchObject({ character_name: 'MAYA', project_title: 'Tape requests', mine: null });
    expect(Object.keys(data as object).sort()).toEqual(['character_name', 'expires_at', 'mine', 'project_title']);
    expect((await get(anonClient())).error).not.toBeNull();
  });
  it('an unknown or malformed token answers null, not an error', async () => {
    expect((await get(cast.riley.client, 'a'.repeat(64))).data).toBeNull();
    expect((await get(cast.riley.client, 'short')).data).toBeNull();
  });
});

describe('sending a tape', () => {
  it('refuses what is not a web link, a name, or a long note, with a sentence', async () => {
    expect((await send(cast.riley.client, { p_url: 'javascript:alert(1)' })).error?.message).toMatch(/web link/);
    expect((await send(cast.riley.client, { p_url: 'https://a b' })).error?.message).toMatch(/web link/);
    expect((await send(cast.riley.client, { p_name: '   ' })).error?.message).toMatch(/name/);
    expect((await send(cast.riley.client, { p_note: 'x'.repeat(1001) })).error?.message).toMatch(/note/);
    expect((await send(cast.riley.client, {}, 'a'.repeat(64))).error?.message).toMatch(/not open/);
    expect((await send(anonClient())).error).not.toBeNull();
  });
  it('an outsider sends one; a second send replaces it (one row per person)', async () => {
    expect((await send(cast.riley.client)).error).toBeNull();
    expect((await send(cast.riley.client, { p_url: 'https://vimeo.com/456' })).error).toBeNull();
    const { data } = await subs(cast.riley.client).select('url, status, character_name, user_id').eq('project_id', projectId);
    expect(data).toEqual([{ url: 'https://vimeo.com/456', status: 'new', character_name: 'MAYA', user_id: cast.riley.id }]);
    expect((await get(cast.riley.client)).data).toMatchObject({ mine: { url: 'https://vimeo.com/456', status: 'new' } });
  });
  it('the casting team and the owner read it; another outsider and a crew member without casting.read do not', async () => {
    expect((await subs(cleo.client).select('id').eq('project_id', projectId)).data).toHaveLength(1);
    expect((await subs(cast.sam.client).select('id').eq('project_id', projectId)).data).toHaveLength(1);
    expect((await subs(dana.client).select('id').eq('project_id', projectId)).data).toEqual([]);
    expect((await subs(cast.jordan.client).select('id').eq('project_id', projectId)).data).toEqual([]);
    expect((await subs(anonClient()).select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
  it('nobody writes a submission directly: not the performer, not the team (except the status)', async () => {
    expect((await subs(cast.riley.client).insert({ request_id: requestId, project_id: projectId, character_name: 'MAYA', user_id: cast.riley.id, name: 'Me', url: 'https://x.test/1' })).error).not.toBeNull();
    expect((await subs(cast.riley.client).update({ status: 'accepted' }).eq('project_id', projectId).select('id')).data ?? []).toEqual([]);
    expect((await subs(cast.riley.client).update({ url: 'https://evil.test/1' } as never).eq('project_id', projectId)).error).not.toBeNull();
    expect((await subs(cleo.client).update({ url: 'https://evil.test/2' } as never).eq('project_id', projectId)).error).not.toBeNull();
    expect((await subs(cleo.client).insert({ request_id: requestId, project_id: projectId, character_name: 'MAYA', user_id: cleo.id, name: 'C', url: 'https://x.test/2' })).error).not.toBeNull();
  });
  it('Sam was told once', async () => {
    const { data } = await adminClient().from('notifications').select('title, body, link, project_id').eq('user_id', cast.sam.id).eq('type', 'casting');
    expect(data).toHaveLength(1);
    expect(data![0].title).toMatch(/MAYA/);
    // The notice names its project (20261225110000), so muting that project mutes it.
    expect(data![0].link).toBe(`/studio?tab=production&view=cast&project=${projectId}`);
    expect(data![0].project_id).toBe(projectId);
  });
});

describe('deciding', () => {
  it('a crew member without Decide casting cannot add a tape to the shortlist', async () => {
    const id = (await subs(cleo.client).select('id').eq('project_id', projectId)).data![0].id;
    expect((await cast.jordan.client.rpc('accept_casting_tape', { p_submission: id })).error).not.toBeNull();
    expect((await cast.riley.client.rpc('accept_casting_tape', { p_submission: id })).error).not.toBeNull();
    expect((await cast.sam.client.from('casting_candidates').select('id').eq('project_id', projectId)).data).toEqual([]);
  });
  it('the team adds it to the shortlist in one step; it cannot be added twice, and the performer cannot change it after', async () => {
    const id = (await subs(cleo.client).select('id').eq('project_id', projectId)).data![0].id;
    const r = await cleo.client.rpc('accept_casting_tape', { p_submission: id });
    expect(r.error).toBeNull();
    const cand = await cast.sam.client.from('casting_candidates').select('character_name, name, user_id, reel_url, note, status').eq('id', r.data as string).single();
    expect(cand.data).toMatchObject({ character_name: 'MAYA', name: 'Riley R', user_id: cast.riley.id, reel_url: 'https://vimeo.com/456', note: 'Take two', status: 'shortlisted' });
    expect((await subs(cleo.client).select('status').eq('id', id).single()).data?.status).toBe('accepted');
    expect((await cleo.client.rpc('accept_casting_tape', { p_submission: id })).error?.message).toMatch(/already/);
    expect((await send(cast.riley.client, { p_url: 'https://vimeo.com/789' })).error?.message).toMatch(/already looked/);
  });
  it('a dismissed tape stays dismissed: the performer can withdraw only while it is new (20261212000100)', async () => {
    expect((await send(dana.client, { p_name: 'Dana D', p_url: 'https://youtu.be/abc' })).error).toBeNull();
    const id = (await subs(dana.client).select('id').eq('project_id', projectId)).data![0].id;
    expect((await subs(cast.sam.client).update({ status: 'dismissed' }).eq('id', id).select('id')).data).toHaveLength(1);
    expect((await send(dana.client, { p_name: 'Dana D', p_url: 'https://youtu.be/def' })).error?.message).toMatch(/already looked/);
    // Withdrawing a dismissed tape would let it come back as new and tell the team again.
    expect((await subs(dana.client).delete().eq('id', id).select('id')).data ?? []).toEqual([]);
    expect((await send(dana.client, { p_name: 'Dana D', p_url: 'https://youtu.be/ghi' })).error?.message).toMatch(/already looked/);
    // The casting team can remove any tape; once it is gone the performer starts fresh.
    expect((await subs(cleo.client).delete().eq('id', id).select('id')).data).toHaveLength(1);
    expect((await send(dana.client, { p_name: 'Dana D', p_url: 'https://youtu.be/jkl' })).error).toBeNull();
    const fresh = (await subs(dana.client).select('id, status').eq('project_id', projectId)).data![0];
    expect(fresh.status).toBe('new');
    // A new tape is still the performer's to withdraw; a crew member without Decide casting removes nothing.
    expect((await subs(cast.jordan.client).delete().eq('id', fresh.id).select('id')).data ?? []).toEqual([]);
    expect((await subs(dana.client).delete().eq('id', fresh.id).select('id')).data).toHaveLength(1);
  });
});

describe('a renamed role (20261215130000)', () => {
  let charId = '';
  let tok = '';
  let reqId = '';
  it('a request is linked to the character it names; a name with no character stays unlinked', async () => {
    const admin = adminClient();
    charId = (await admin.from('characters').insert({ project_id: projectId, name: 'JUNO' }).select('id').single()).data!.id;
    const made = await requests(cleo.client).insert({ project_id: projectId, character_name: 'JUNO' }).select('id, token, character_id').single();
    expect(made.error).toBeNull();
    expect(made.data!.character_id).toBe(charId);
    tok = made.data!.token; reqId = made.data!.id;
    const loose = await requests(cleo.client).insert({ project_id: projectId, character_name: 'NOBODY HERE' }).select('id, character_id').single();
    expect(loose.error).toBeNull();
    expect(loose.data!.character_id).toBeNull();
    await admin.from('casting_tape_requests').delete().eq('id', loose.data!.id);
    // The caller cannot choose the link: it is not in the column grant.
    expect((await requests(cleo.client).insert({ project_id: projectId, character_name: 'JUNO', character_id: charId } as never)).error).not.toBeNull();
  });
  it('a tape sent to the link carries the character; the performer sees the name after a rename, and the team finds it by the id', async () => {
    expect((await send(cast.riley.client, { p_name: 'Riley J', p_url: 'https://vimeo.com/juno' }, tok)).error).toBeNull();
    const before = (await subs(cleo.client).select('character_id, character_name').eq('request_id', reqId).single()).data;
    expect(before).toMatchObject({ character_id: charId, character_name: 'JUNO' });
    await adminClient().from('characters').update({ name: 'JUNO ROSE' }).eq('id', charId);
    expect((await get(cast.riley.client, tok)).data).toMatchObject({ character_name: 'JUNO ROSE' });
    // The performer's own tape list resolves the current name too, and shows nobody else's tapes; anon is refused.
    const mine = await cast.riley.client.rpc('my_casting_tapes');
    expect(mine.error).toBeNull();
    expect((mine.data as Array<{ url: string; character_name: string }>).find((t) => t.url === 'https://vimeo.com/juno')?.character_name).toBe('JUNO ROSE');
    // The project is named while the link is open, as the link itself names it (4.15, 20270101220000).
    const projectTitle = (await adminClient().from('projects').select('title').eq('id', projectId).single()).data!.title;
    expect((mine.data as Array<{ url: string; project_title: string | null }>).find((t) => t.url === 'https://vimeo.com/juno')?.project_title).toBe(projectTitle);
    const danaTapes = (await dana.client.rpc('my_casting_tapes')).data as Array<{ url: string }>;
    expect(danaTapes.some((t) => t.url === 'https://vimeo.com/juno')).toBe(false);
    expect((await anonClient().rpc('my_casting_tapes')).error).not.toBeNull();
    const byId = await requests(cleo.client).select('id').eq('project_id', projectId).eq('character_id', charId);
    expect(byId.data).toHaveLength(1);
    expect((await subs(cleo.client).select('id').eq('project_id', projectId).eq('character_id', charId)).data).toHaveLength(1);
  });
  it('accepting it after the rename shortlists the performer under the new name, and makes no second character', async () => {
    const id = (await subs(cleo.client).select('id').eq('request_id', reqId).single()).data!.id;
    const r = await cleo.client.rpc('accept_casting_tape', { p_submission: id });
    expect(r.error).toBeNull();
    const cand = await cast.sam.client.from('casting_candidates').select('character_name, character_id').eq('id', r.data as string).single();
    expect(cand.data).toMatchObject({ character_name: 'JUNO ROSE', character_id: charId });
    const chars = await adminClient().from('characters').select('name').eq('project_id', projectId).in('name', ['JUNO', 'JUNO ROSE']);
    expect((chars.data ?? []).map((c) => c.name)).toEqual(['JUNO ROSE']);
  });
  it('removing the character leaves the request and the tape, unlinked, with their names', async () => {
    await adminClient().from('casting_candidates').delete().eq('project_id', projectId).eq('character_id', charId);
    await adminClient().from('characters').delete().eq('id', charId);
    const left = await requests(cleo.client).select('character_id, character_name').eq('id', reqId).single();
    expect(left.data).toMatchObject({ character_id: null });
    expect((await get(cast.riley.client, tok)).data).toMatchObject({ character_name: 'JUNO' });
    expect(((await cast.riley.client.rpc('my_casting_tapes')).data as Array<{ url: string; character_name: string }>).find((t) => t.url === 'https://vimeo.com/juno')?.character_name).toBe('JUNO');
    // Once the link is closed the performer's list stops naming the project: the link would not show it either.
    await adminClient().from('casting_tape_requests').update({ revoked_at: new Date().toISOString() }).eq('id', reqId);
    expect(((await cast.riley.client.rpc('my_casting_tapes')).data as Array<{ url: string; project_title: string | null }>).find((t) => t.url === 'https://vimeo.com/juno')?.project_title).toBeNull();
    await adminClient().from('casting_tape_requests').delete().eq('id', reqId);
  });
});

describe('closing a link', () => {
  it('a closed link answers like an unknown one and takes no more tapes', async () => {
    expect((await requests(cast.jordan.client).update({ revoked_at: new Date().toISOString() }).eq('id', requestId).select('id')).data ?? []).toEqual([]);
    expect((await requests(cleo.client).update({ revoked_at: new Date().toISOString() }).eq('id', requestId).select('id')).data).toHaveLength(1);
    expect((await get(dana.client)).data).toBeNull();
    expect((await send(dana.client)).error?.message).toMatch(/not open/);
  });
  it('an expired link does the same', async () => {
    const made = await requests(cast.sam.client).insert({ project_id: projectId, character_name: 'REX' }).select('id, token').single();
    expect((await get(dana.client, made.data!.token)).data).toMatchObject({ character_name: 'REX' });
    await adminClient().from('casting_tape_requests').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('id', made.data!.id);
    expect((await get(dana.client, made.data!.token)).data).toBeNull();
    expect((await send(dana.client, {}, made.data!.token)).error?.message).toMatch(/not open/);
  });
  it('deleting the project takes the links and the tapes with it', async () => {
    const { projectId: p2 } = await createCrewedProject(cast, 'Tape requests gone');
    const q = await requests(cast.sam.client).insert({ project_id: p2, character_name: 'ZED' }).select('id, token').single();
    expect((await send(dana.client, { p_name: 'Dana D' }, q.data!.token)).error).toBeNull();
    await adminClient().from('projects').delete().eq('id', p2);
    expect((await adminClient().from('casting_tape_requests').select('id').eq('id', q.data!.id)).data).toEqual([]);
    expect((await adminClient().from('casting_tape_submissions').select('id').eq('request_id', q.data!.id)).data).toEqual([]);
  });
});
