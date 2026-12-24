import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The whole of what a logged-out visitor can call. A new anon-callable function fails here until it is listed, and if it
// takes a link token it is probed with the others: a guessed token, or a real token of another kind, opens nothing.
const TOKEN_READERS = ['get_press_kit', 'get_review', 'get_shared_board', 'get_shared_lookbook', 'get_shared_portfolio', 'get_shared_project', 'get_shared_script', 'get_signing'] as const;
const TOKEN_OTHERS = ['add_review_comment', 'calendar_feed', 'decide_review', 'decline_signing', 'sign_document'];
// No link token: public listings, a public handle or id, and the two logs.
const PUBLIC = ['get_person_credits', 'get_platform_stats', 'get_portfolio_page', 'get_public_showcase', 'get_published_media', 'get_recent_work', 'list_public_portfolios', 'log_password_breach', 'report_client_error'];

let cast: Cast;
let signingToken: string;

beforeAll(async () => {
  cast = await createCast();
  const { projectId } = await createCrewedProject(cast, 'Anon surface');
  const doc = await adminClient().from('project_documents').insert({ project_id: projectId, kind: 'release', title: 'Release', status: 'pending' }).select('id').single();
  if (doc.error) throw doc.error;
  const req = await cast.sam.client.from('signing_requests')
    .insert({ project_id: projectId, document_id: doc.data.id, title: 'Release', body: 'I agree.', signer_label: 'Guest', created_by: cast.sam.id })
    .select('token').single();
  if (req.error) throw req.error;
  signingToken = req.data.token;
});

afterAll(async () => {
  await destroyCast(cast);
});

const nothing = (data: unknown) => data === null || data === false || (Array.isArray(data) && data.length === 0);
const visitors = () => [['anon', anonClient()], ['an outsider', cast.riley.client]] as const;

describe('the logged-out surface', () => {
  it('is exactly the listed functions', async () => {
    const key = process.env.SUPABASE_TEST_ANON_KEY!;
    const res = await fetch(`${process.env.SUPABASE_TEST_URL}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const spec = (await res.json()) as { paths: Record<string, unknown> };
    const callable = Object.keys(spec.paths).filter((p) => p.startsWith('/rpc/')).map((p) => p.slice(5)).sort();
    expect(callable).toEqual([...TOKEN_READERS, ...TOKEN_OTHERS, ...PUBLIC].sort());
  });

  it('opens nothing for a guessed, empty or another surface’s token', async () => {
    // The signing token is real: it opens its own page, and only that one.
    expect((await anonClient().rpc('get_signing', { p_token: signingToken })).data).toHaveLength(1);
    for (const [who, client] of visitors()) {
      for (const token of ['', 'a'.repeat(64), signingToken]) {
        for (const fn of TOKEN_READERS) {
          if (fn === 'get_signing' && token === signingToken) continue;
          const r = await client.rpc(fn, { p_token: token });
          expect(r.error, `${who} ${fn}`).toBeNull();
          expect(nothing(r.data), `${who} ${fn} with ${token.slice(0, 6) || 'an empty token'}: ${JSON.stringify(r.data)}`).toBe(true);
        }
      }
    }
  });

  it('writes nothing with a token that is not the link’s own', async () => {
    const version = '00000000-0000-0000-0000-000000000000';
    for (const [who, client] of visitors()) {
      for (const token of ['', 'a'.repeat(64), signingToken]) {
        expect((await client.rpc('add_review_comment', { p_token: token, p_version: version, p_name: 'Riley', p_body: 'x' })).data, `${who} comment`).toBe(false);
        expect((await client.rpc('decide_review', { p_token: token, p_version: version, p_decision: 'approved', p_name: 'Riley' })).data, `${who} decide`).toBe(false);
      }
      for (const token of ['', 'a'.repeat(64)]) {
        expect((await client.rpc('sign_document', { p_token: token, p_name: 'Riley Outsider', p_agree: true })).data, `${who} sign`).toBe(false);
        expect((await client.rpc('decline_signing', { p_token: token })).data, `${who} decline`).toBe(false);
      }
      expect((await client.rpc('calendar_feed', { p_token: version })).data, `${who} calendar`).toEqual([]);
    }
    const row = await cast.sam.client.from('signing_requests').select('status, signed_name').eq('token', signingToken).single();
    expect(row.data).toEqual({ status: 'pending', signed_name: null });
  });
});
