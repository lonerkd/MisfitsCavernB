import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { addItems } from '@/lib/api/handlers/intake';
import { promoteIntake } from '@/lib/api/handlers/promote';
import { type Principal } from '@/lib/api/principal';
import type { Database } from '@/lib/supabase/database.types';
import { classifyUrl } from '@/lib/studio/media-kind';
import { createCast, destroyCast, type Cast, type Client, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Promote (BACKLOG 3.88, build pack slice 5, 2.4): a person moves one of their kept items into the project. The handler
// runs with each persona's own client, so RLS, the meter and the event log decide every answer.
let cast: Cast;
let projectId: string;
let pendingPid: string;
let db: pg.Client;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const uniq = (s: string) => `${s} ${Date.now()} ${Math.random()}`;
const keep = async (p: Persona, raw: string) => {
  const r = await addItems(p.client, me(p), projectId, JSON.stringify({ items: [raw] }));
  return (r.added[0] ?? r.repeats[0]).id;
};
const promote = (p: Persona, id: string, body: unknown, pid = projectId, client: Client = p.client) =>
  promoteIntake(client, me(p), pid, id, typeof body === 'string' ? body : JSON.stringify(body));
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
const intake = async (id: string) => (await db.query('select state, promoted_item from public.intake_items where id = $1', [id])).rows[0];

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Promote'));
  const p = await cast.sam.client.from('projects').insert({ title: 'Promote, pending', creator_id: cast.sam.id }).select('id').single();
  expect(p.error).toBeNull();
  pendingPid = p.data!.id;
  expect((await cast.sam.client.from('project_crew').insert({ project_id: pendingPid, user_id: cast.riley.id, status: 'pending' })).error).toBeNull();
});
afterEach(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('as a spark', () => {
  it('promote_note_as_spark_creates_an_item_and_marks_the_row', async () => {
    const id = await keep(cast.sam, uniq('a line worth keeping'));
    const r = await promote(cast.sam, id, { as: 'spark' });
    expect(r).toMatchObject({ created: true, marked: true, truncated: false, entity: { kind: 'spark', tier: 'spark', table: 'project_items' } });
    expect(await intake(id)).toEqual({ state: 'promoted', promoted_item: r.entity.id });
    const e = await db.query('select kind, label from public.entities where id = $1', [r.entity.id]);
    expect(e.rows[0]).toEqual({ kind: 'spark', label: r.entity.label });
  });

  it('spark_item_fields_hold_text_url_and_key', async () => {
    const note = uniq('the hook');
    const nid = await keep(cast.sam, note);
    const n = await promote(cast.sam, nid, { as: 'spark', label: '  My   hook ' });
    expect(n.entity.label).toBe('My hook');
    const nrow = (await db.query('select fields, i.key from public.project_items p, public.intake_items i where p.id = $1 and i.id = $2', [n.entity.id, nid])).rows[0];
    expect(nrow.fields).toEqual({ text: note, intake_key: nrow.key });

    const url = `https://example.com/spark/${randomUUID()}`;
    const lid = await keep(cast.sam, url);
    const l = await promote(cast.sam, lid, { as: 'spark' });
    const lrow = (await db.query('select fields from public.project_items where id = $1', [l.entity.id])).rows[0];
    expect(lrow.fields.url).toBe(url);
    expect(lrow.fields.text).toBeUndefined();
  });

  it('promote_again_returns_the_same_entity_created_false', async () => {
    const id = await keep(cast.sam, uniq('once'));
    const a = await promote(cast.sam, id, { as: 'spark' });
    const b = await promote(cast.sam, id, { as: 'spark' });
    expect(b).toMatchObject({ created: false, marked: true, entity: { id: a.entity.id } });
    expect((await db.query(`select count(*)::int n from public.project_items where project_id = $1 and kind = 'spark' and fields->>'intake_key' = (select key from public.intake_items where id = $2)`, [projectId, id])).rows[0].n).toBe(1);
  });

  it('a long note is cut to 4,000 characters and says so', async () => {
    const id = await keep(cast.sam, `${uniq('long')} ${'x'.repeat(4500)}`);
    const r = await promote(cast.sam, id, { as: 'spark' });
    expect(r.truncated).toBe(true);
    expect((await db.query(`select char_length(fields->>'text') n from public.project_items where id = $1`, [r.entity.id])).rows[0].n).toBe(4000);
  });
});

describe('as a reference or a note', () => {
  it('promote_link_as_reference_creates_a_library_link', async () => {
    const url = `https://example.com/ref/${randomUUID()}`;
    const id = await keep(cast.sam, url);
    const r = await promote(cast.sam, id, { as: 'reference', label: 'The reference' });
    expect(r).toMatchObject({ created: true, marked: true, entity: { kind: 'media', table: 'media', tier: 'reference', label: 'The reference' } });
    const m = (await db.query('select external_url, created_by from public.media where id = $1', [r.entity.id])).rows[0];
    expect(m).toEqual({ external_url: classifyUrl(url)!.url, created_by: cast.sam.id });
  });

  it('half_done_promote_is_finished_by_a_second_call', async () => {
    const url = `https://example.com/half/${randomUUID()}`;
    const id = await keep(cast.sam, url);
    const made = await cast.sam.client.from('media').insert({ project_id: projectId, kind: 'link', title: 'made first', external_url: classifyUrl(url)!.url, created_by: cast.sam.id }).select('id').single();
    expect(made.error).toBeNull();
    const r = await promote(cast.sam, id, { as: 'reference' });
    expect(r).toMatchObject({ created: false, marked: true, entity: { id: made.data!.id } });
    expect(await intake(id)).toEqual({ state: 'promoted', promoted_item: made.data!.id });
  });

  it('promote_note_as_reference_is_400_not_a_link', async () => {
    const id = await keep(cast.sam, uniq('not a link'));
    const e = await refused(promote(cast.sam, id, { as: 'reference' }));
    expect([e.status, e.details.reason]).toEqual([400, 'not_a_link']);
    expect((await intake(id)).state).toBe('kept');
  });

  it('long_note_as_note_is_truncated_and_says_so', async () => {
    const id = await keep(cast.sam, `${uniq('notes')}\n${'y'.repeat(6000)}`);
    const r = await promote(cast.sam, id, { as: 'note' });
    expect(r).toMatchObject({ created: true, truncated: true, entity: { tier: 'concept', table: 'media' } });
    const m = (await db.query('select kind, char_length(notes) n from public.media where id = $1', [r.entity.id])).rows[0];
    expect(m).toEqual({ kind: 'note', n: 5000 });
  });

  it('deleting_the_thing_reads_the_spark_as_kept_was_promoted', async () => {
    const id = await keep(cast.sam, uniq('gone later'));
    const r = await promote(cast.sam, id, { as: 'note' });
    expect((await cast.sam.client.from('media').delete().eq('id', r.entity.id)).error).toBeNull();
    expect(await intake(id)).toEqual({ state: 'promoted', promoted_item: null });
    const again = await promote(cast.sam, id, { as: 'spark' });
    expect(again).toMatchObject({ created: true, marked: true, entity: { kind: 'spark' } });
  });
});

describe('the log', () => {
  it('promotion_is_logged_with_the_person_surface_sparks_and_the_request_id', async () => {
    const id = await keep(cast.sam, uniq('logged'));
    const token = (await cast.sam.client.auth.getSession()).data.session!.access_token;
    const requestId = randomUUID();
    const client = createClient<Database>(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}`, 'x-cavern-surface': 'sparks', 'x-cavern-request': requestId } },
    });
    const r = await promote(cast.sam, id, { as: 'spark' }, projectId, client);
    const ev = await db.query(`select actor_user, source, surface, request_id::text, op from public.project_events where table_name = 'project_items' and row_id = $1`, [r.entity.id]);
    expect(ev.rows).toEqual([{ actor_user: cast.sam.id, source: 'ui', surface: 'sparks', request_id: requestId, op: 'insert' }]);
  });

  it('the_intake_update_is_not_logged', async () => {
    const id = await keep(cast.sam, uniq('quiet'));
    await promote(cast.sam, id, { as: 'spark' });
    expect((await db.query(`select count(*)::int n from public.project_events where row_id = $1`, [id])).rows[0].n).toBe(0);
  });
});

describe('who may promote', () => {
  it('someone_elses_item_is_404', async () => {
    const id = await keep(cast.sam, uniq('sams'));
    const e = await refused(promote(cast.jordan, id, { as: 'spark' }));
    expect(e.status).toBe(404);
    expect((await intake(id)).state).toBe('kept');
  });

  it('pending_crew_is_404', async () => {
    const r = await db.query(`insert into public.intake_items (project_id, user_id, key, raw) values ($1, $2, 'ik1:note:' || encode(sha256(gen_random_uuid()::text::bytea), 'hex'), 'a pending line') returning id`, [pendingPid, cast.riley.id]);
    const e = await refused(promote(cast.riley, r.rows[0].id, { as: 'spark' }, pendingPid));
    expect(e.status).toBe(404);
  });

  it('outsider_is_404', async () => {
    const id = await keep(cast.sam, uniq('outsider'));
    const e = await refused(promote(cast.riley, id, { as: 'spark' }));
    expect(e.status).toBe(404);
  });

  it('an agent is refused, whatever it holds', async () => {
    const id = await keep(cast.sam, uniq('agent'));
    const e = await refused(promoteIntake(cast.sam.client, { kind: 'agent' } as unknown as Principal, projectId, id, JSON.stringify({ as: 'spark' })));
    expect([e.status, e.details.reason]).toEqual([403, 'people_only']);
  });

  it('jordan_sees_the_spark_item_not_sams_intake', async () => {
    const id = await keep(cast.sam, uniq('shared now'));
    const r = await promote(cast.sam, id, { as: 'spark' });
    const item = await cast.jordan.client.from('project_items').select('id').eq('id', r.entity.id);
    expect(item.data).toHaveLength(1);
    const kept = await cast.jordan.client.from('intake_items').select('id').eq('id', id);
    expect(kept.data).toEqual([]);
  });
});

describe('the body', () => {
  it('refuses an unknown field, a bad kind and an empty label', async () => {
    const id = await keep(cast.sam, uniq('body'));
    expect((await refused(promote(cast.sam, id, { as: 'spark', extra: 1 }))).details).toMatchObject({ reason: 'unknown_field', path: 'extra' });
    expect((await refused(promote(cast.sam, id, { as: 'scene' }))).details.reason).toBe('bad_as');
    expect((await refused(promote(cast.sam, id, { as: 'spark', label: '   ' }))).details.reason).toBe('bad_label');
    expect((await refused(promote(cast.sam, id, 'x'.repeat(5000)))).status).toBe(413);
  });
});
