import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, setVisibility, tinyPng } from './support/project';

// Files by their exact path, as a logged-out visitor and as a signed-in outsider. Every refused file really exists (its
// owner reads it), and most sit one condition away from a file the public may open. A new bucket fails the first test.
type Client = Cast['sam']['client'];
let cast: Cast;
const stored: Array<[string, string]> = [];
const open: Record<string, string> = {};
const closed: Record<string, string> = {};
let paper: string;
let clip: string;

const ok = <T>(r: { data: T; error: unknown }): NonNullable<T> => {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
};
const okWrite = (r: { error: unknown }) => {
  if (r.error) throw r.error;
};

const put = async (client: Client, bucket: string, path: string, body = tinyPng(), type = 'image/png') => {
  okWrite(await client.storage.from(bucket).upload(path, body, { contentType: type }));
  stored.push([bucket, path]);
  return path;
};

/** A library file of the project, by the owner. */
const libraryFile = async (projectId: string, shared = false) => {
  const id = randomUUID();
  const path = await put(cast.sam.client, 'project-media', `${projectId}/${id}/frame.png`);
  okWrite(await cast.sam.client.from('media').insert({ id, project_id: projectId, kind: 'image', title: 'Frame', storage_path: path, mime_type: 'image/png', shared, created_by: cast.sam.id }));
  return { id, path };
};

const boardWith = async (projectId: string, mediaId: string, expired: boolean) => {
  const sam = cast.sam.client;
  const board = ok(await sam.from('mood_boards').insert({ project_id: projectId, name: `Board ${randomUUID()}`, created_by: cast.sam.id }).select('id').single());
  okWrite(await sam.from('mood_board_items').insert({ board_id: board.id, project_id: projectId, media_id: mediaId } as never));
  okWrite(await sam.from('mood_board_shares').insert({ board_id: board.id, project_id: projectId }));
  if (expired) okWrite(await adminClient().from('mood_board_shares').update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq('board_id', board.id));
};

const sentForReview = async (projectId: string, mediaId: string, revoked: boolean) => {
  const sam = cast.sam.client;
  const version = ok(await sam.from('item_versions').insert({ project_id: projectId, entity_id: mediaId, label: 'Cut' }).select('id').single());
  okWrite(await sam.from('item_versions').update({ status: 'sent' }).eq('id', version.id));
  const link = ok(await sam.from('review_links').insert({ project_id: projectId, version_ids: [version.id], layer: 'guest' }).select('id').single());
  if (revoked) okWrite(await sam.from('review_links').update({ revoked_at: new Date().toISOString() }).eq('id', link.id));
};

beforeAll(async () => {
  cast = await createCast();
  const sam = cast.sam.client;
  const linked = (await createCrewedProject(cast, 'Storage link')).projectId;
  await setVisibility(cast, linked, 'link');
  const team = (await createCrewedProject(cast, 'Storage team')).projectId;

  open.published = (await libraryFile(linked, true)).path;
  const onBoard = await libraryFile(team);
  await boardWith(team, onBoard.id, false);
  open.onSharedBoard = onBoard.path;
  const inReview = await libraryFile(team);
  await sentForReview(team, inReview.id, false);
  open.sentForReview = inReview.path;

  closed.unpublished = (await libraryFile(linked)).path;
  closed.publishedInTeamProject = (await libraryFile(team, true)).path;
  // Hidden by an admin while a live board still holds it (hiding already un-publishes, so only a link could leak it).
  const hidden = await libraryFile(team);
  await boardWith(team, hidden.id, false);
  okWrite(await adminClient().from('media').update({ hidden_at: new Date().toISOString() }).eq('id', hidden.id));
  closed.hiddenByAdmin = hidden.path;
  const old = await libraryFile(team);
  await boardWith(team, old.id, true);
  closed.onExpiredBoardLink = old.path;
  const gone = await libraryFile(team);
  await sentForReview(team, gone.id, true);
  closed.onRevokedReviewLink = gone.path;

  const doc = ok(await adminClient().from('project_documents').insert({ project_id: linked, kind: 'release', title: 'Release', status: 'pending' }).select('id').single());
  paper = await put(sam, 'project-papers', `${linked}/${doc.id}/release.png`);
  clip = await put(sam, 'sfx_library', `${cast.sam.id}/${randomUUID()}.wav`, new Blob([new Uint8Array(64)], { type: 'audio/wav' }), 'audio/wav');
});

afterAll(async () => {
  for (const [bucket, path] of stored) await adminClient().storage.from(bucket).remove([path]);
  await destroyCast(cast);
});

const visitors = () => [['anon', anonClient()], ['an outsider', cast.riley.client]] as const;

/** What the client can get of the file, by each way of reading a path. */
async function reads(client: Client, bucket: string, path: string) {
  const s = client.storage.from(bucket);
  return {
    download: !!(await s.download(path)).data,
    sign: !!(await s.createSignedUrl(path, 60)).data?.signedUrl,
    signMany: !!(await s.createSignedUrls([path], 60)).data?.[0]?.signedUrl,
    info: !!(await s.info(path)).data,
  };
}
const NONE = { download: false, sign: false, signMany: false, info: false };

describe('storage, for people outside the project', () => {
  it('has exactly these buckets, and only the sound library is public', async () => {
    const buckets = ok(await adminClient().storage.listBuckets()).map((b) => [b.id, b.public]).sort();
    expect(buckets).toEqual([['character-voices', false], ['project-media', false], ['project-papers', false], ['sfx_library', true], ['support-screenshots', false]]);
  });

  it('the files it refuses exist, and the public ones open for a visitor', async () => {
    for (const [name, path] of Object.entries({ ...closed, ...open })) expect((await reads(cast.sam.client, 'project-media', path)).download, name).toBe(true);
    for (const [who, client] of visitors()) {
      for (const [name, path] of Object.entries(open)) {
        const got = await reads(client, 'project-media', path);
        expect([got.download, got.sign, got.signMany], `${who} ${name}`).toEqual([true, true, true]);
      }
    }
    // The owner gets every way of reading, and sees each folder listed, so the refusals below are refusals.
    const all = { download: true, sign: true, signMany: true, info: true };
    for (const [bucket, path] of [['project-media', closed.unpublished], ['project-papers', paper], ['sfx_library', clip]]) {
      expect(await reads(cast.sam.client, bucket, path), bucket).toEqual(all);
      expect((await cast.sam.client.storage.from(bucket).list(path.slice(0, path.lastIndexOf('/')))).data, bucket).not.toHaveLength(0);
    }
  });

  it('gives a visitor or an outsider none of the others, by download, signing or info', async () => {
    for (const [who, client] of visitors()) {
      for (const [name, path] of Object.entries(closed)) {
        expect(await reads(client, 'project-media', path), `${who} ${name}`).toEqual(NONE);
      }
      expect(await reads(client, 'project-papers', paper), `${who} paper`).toEqual(NONE);
      // The sound library is public by design (below): a whole address reads, but nobody else can sign or list it.
      const sound = await reads(client, 'sfx_library', clip);
      expect([sound.sign, sound.signMany], `${who} clip`).toEqual([false, false]);
      for (const bucket of ['project-papers', 'sfx_library']) {
        const file = bucket === 'sfx_library' ? clip : paper;
        const inFolder = file.slice(0, file.lastIndexOf('/'));
        expect((await client.storage.from(bucket).list(inFolder)).data ?? [], `${who} lists ${bucket}`).toEqual([]);
        expect((await client.storage.from(bucket).list('')).data ?? [], `${who} lists ${bucket} root`).toEqual([]);
      }
    }
    // Public by design: a sound clip opens for anyone who has its whole address.
    const url = anonClient().storage.from('sfx_library').getPublicUrl(clip).data.publicUrl;
    expect((await fetch(url)).status).toBe(200);
  });

  it('lets an outsider copy none of them into their own project', async () => {
    // Only someone with a folder of their own can copy, so the outsider gets one; copying an open file works.
    const riley = cast.riley.client;
    const own = ok(await riley.from('projects').insert({ title: 'Riley', creator_id: cast.riley.id }).select('id').single()).id;
    const copy = async (from: string) => {
      const to = `${own}/${randomUUID()}/copy.png`;
      const r = await riley.storage.from('project-media').copy(from, to);
      if (!r.error) stored.push(['project-media', to]);
      return !r.error;
    };
    expect(await copy(open.published), 'the control').toBe(true);
    for (const [name, path] of Object.entries(closed)) expect(await copy(path), name).toBe(false);
  });

  it('lets a visitor or an outsider write, replace and delete nothing', async () => {
    const targets: Array<[string, string]> = [['project-media', open.published], ['project-media', closed.unpublished], ['project-papers', paper], ['sfx_library', clip]];
    for (const [who, client] of visitors()) {
      for (const [bucket, path] of targets) {
        const s = client.storage.from(bucket);
        const before = ok(await adminClient().storage.from(bucket).download(path)).size;
        const fresh = `${path.split('/').slice(0, -1).join('/')}/${randomUUID()}.png`;
        const body = new Blob([new Uint8Array(3)], { type: bucket === 'sfx_library' ? 'audio/wav' : 'image/png' });
        expect((await s.upload(fresh, body)).error, `${who} adds to ${bucket}`).not.toBeNull();
        expect((await s.upload(path, body, { upsert: true })).error, `${who} replaces in ${bucket}`).not.toBeNull();
        expect((await s.createSignedUploadUrl(fresh)).data, `${who} gets an upload link for ${bucket}`).toBeNull();
        await s.remove([path]);
        expect(ok(await adminClient().storage.from(bucket).download(path)).size, `${who} left ${bucket} as it was`).toBe(before);
      }
    }
  });
});
