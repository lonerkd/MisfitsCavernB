import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, setVisibility } from './support/project';

// Every function (by name) a logged-out visitor can call. A new one fails here until it is listed; one that takes a link
// token gets a real link below, so that a guessed token or another link's token is probed against something it could leak.
const TOKEN_READERS = ['get_press_kit', 'get_review', 'get_shared_board', 'get_shared_lookbook', 'get_shared_portfolio', 'get_shared_project', 'get_shared_script', 'get_signing'] as const;
const TOKEN_OTHERS = ['add_review_comment', 'calendar_feed', 'decide_review', 'decline_signing', 'sign_document'];
// No link token: public listings, a public handle or id, and the two logs.
const PUBLIC = ['get_person_credits', 'get_platform_stats', 'get_portfolio_page', 'get_public_showcase', 'get_published_media', 'get_recent_work', 'list_public_portfolios', 'log_password_breach', 'report_client_error'];
type Reader = (typeof TOKEN_READERS)[number];

let cast: Cast;
let versionId: string;
let feedToken: string;
/** Each reader's own working link. */
let own: Record<Reader, string>;

const ok = <T>(r: { data: T; error: unknown }): NonNullable<T> => {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
};

beforeAll(async () => {
  cast = await createCast();
  const sam = cast.sam.client;
  const { projectId, shareToken } = await createCrewedProject(cast, 'Anon surface');
  await setVisibility(cast, projectId, 'link');

  const scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY\n\nThe pitch.');
  ok(await sam.from('scripts').update({ shared: true }).eq('id', scriptId));
  const script = ok(await sam.from('scripts').select('share_token').eq('id', scriptId).single());

  versionId = ok(await sam.from('item_versions').insert({ project_id: projectId, script_id: scriptId, label: 'Cut 1' }).select('id').single()).id;
  ok(await sam.from('item_versions').update({ status: 'sent' }).eq('id', versionId));
  const review = ok(await sam.from('review_links').insert({ project_id: projectId, version_ids: [versionId], layer: 'guest' }).select('token').single());

  const board = ok(await sam.from('mood_boards').insert({ project_id: projectId, name: 'Palette' }).select('id').single());
  const share = ok(await sam.from('mood_board_shares').insert({ board_id: board.id, project_id: projectId }).select('token').single());

  const piece = ok(await sam.from('portfolio_projects').insert({ user_id: cast.sam.id, title: 'Unlisted piece', visibility: 'unlisted' }).select('share_token').single());

  const doc = ok(await adminClient().from('project_documents').insert({ project_id: projectId, kind: 'release', title: 'Release', status: 'pending' }).select('id').single());
  const signing = ok(await sam.from('signing_requests')
    .insert({ project_id: projectId, document_id: doc.id, title: 'Release', body: 'I agree.', signer_label: 'Guest', created_by: cast.sam.id })
    .select('token').single());

  ok(await sam.from('project_tasks').insert({ project_id: projectId, title: 'Lock picture', assigned_to: cast.sam.id, due_date: '2027-01-15' }));
  feedToken = ok(await sam.from('calendar_feeds').insert({ user_id: cast.sam.id }).select('token').single()).token;

  own = {
    get_press_kit: shareToken!,
    get_shared_lookbook: shareToken!,
    get_shared_project: shareToken!,
    get_review: review.token,
    get_shared_board: share.token,
    get_shared_portfolio: piece.share_token!,
    get_shared_script: script.share_token!,
    get_signing: signing.token,
  };
});

afterAll(async () => {
  await destroyCast(cast);
});

const nothing = (data: unknown) => data === null || data === false || (Array.isArray(data) && data.length === 0);
const visitors = () => [['anon', anonClient()], ['an outsider', cast.riley.client]] as const;
const GUESSES = ['', 'a'.repeat(64)];

describe('the logged-out surface', () => {
  it('is exactly the listed functions', async () => {
    const key = process.env.SUPABASE_TEST_ANON_KEY!;
    const res = await fetch(`${process.env.SUPABASE_TEST_URL}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const spec = (await res.json()) as { paths: Record<string, unknown> };
    const callable = Object.keys(spec.paths).filter((p) => p.startsWith('/rpc/')).map((p) => p.slice(5)).sort();
    expect(callable).toEqual([...TOKEN_READERS, ...TOKEN_OTHERS, ...PUBLIC].sort());
  });

  it('each link opens its own page, so the refusals below have something to refuse', async () => {
    for (const fn of TOKEN_READERS) {
      const r = await anonClient().rpc(fn, { p_token: own[fn] });
      expect(r.error, fn).toBeNull();
      expect(nothing(r.data), `${fn} should open with its own link`).toBe(false);
    }
    expect((await anonClient().rpc('calendar_feed', { p_token: feedToken })).data).not.toHaveLength(0);
  });

  it('opens nothing for a guessed, empty or another link’s token', async () => {
    for (const [who, client] of visitors()) {
      for (const fn of TOKEN_READERS) {
        const others = Object.values(own).filter((t) => t !== own[fn]);
        for (const token of new Set([...GUESSES, ...others, feedToken])) {
          const r = await client.rpc(fn, { p_token: token });
          expect(r.error, `${who} ${fn}`).toBeNull();
          expect(nothing(r.data), `${who} ${fn} with ${token.slice(0, 6) || 'an empty token'}: ${JSON.stringify(r.data)}`).toBe(true);
        }
      }
      expect((await client.rpc('calendar_feed', { p_token: '00000000-0000-0000-0000-000000000000' })).data, `${who} calendar`).toEqual([]);
    }
  });

  it('writes nothing with a token that is not the link’s own', async () => {
    for (const [who, client] of visitors()) {
      // The version is real and sent: only the token stands between a visitor and it.
      for (const token of [...GUESSES, ...Object.values(own).filter((t) => t !== own.get_review)]) {
        expect((await client.rpc('add_review_comment', { p_token: token, p_version: versionId, p_name: 'Riley', p_body: 'x' })).data, `${who} comment`).toBe(false);
        expect((await client.rpc('decide_review', { p_token: token, p_version: versionId, p_decision: 'approved', p_name: 'Riley' })).data, `${who} decide`).toBe(false);
      }
      for (const token of [...GUESSES, ...Object.values(own).filter((t) => t !== own.get_signing)]) {
        expect((await client.rpc('sign_document', { p_token: token, p_name: 'Riley Outsider', p_agree: true })).data, `${who} sign`).toBe(false);
        expect((await client.rpc('decline_signing', { p_token: token })).data, `${who} decline`).toBe(false);
      }
    }
    const row = ok(await cast.sam.client.from('signing_requests').select('status, signed_name').eq('token', own.get_signing).single());
    expect(row).toEqual({ status: 'pending', signed_name: null });
    const version = ok(await adminClient().from('item_versions').select('guest_decision').eq('id', versionId).single());
    expect(version.guest_decision).toBeNull();
    // And the right link does write, so the false answers above were refusals.
    expect((await anonClient().rpc('add_review_comment', { p_token: own.get_review, p_version: versionId, p_name: 'Guest', p_body: 'Seen.' })).data).toBe(true);
  });
});
