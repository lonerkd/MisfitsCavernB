import { describe, it, expect, vi, beforeEach } from 'vitest';

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({ inserted: [] as Row[], insertError: null as null | { code?: string; message: string }, selectData: [] as Row[], signed: [] as Row[], deletes: [] as Array<[string, unknown]>, insertGate: null as null | Promise<unknown> }));

vi.mock('./client', () => ({
  supabase: {
    from: () => {
      const b: Record<string, unknown> = {
        select: () => b, eq: (c: string, v: unknown) => { h.deletes.push([c, v]); return b; }, order: () => b, limit: () => b,
        insert: (r: Row) => { if (!h.insertError) h.inserted.push(r); return (h.insertGate ?? Promise.resolve()).then(() => ({ error: h.insertError })); },
        delete: () => b,
        then: (resolve: (v: unknown) => void) => resolve({ data: h.selectData, error: null }),
      };
      return b;
    },
    storage: { from: () => ({ createSignedUrls: () => Promise.resolve({ data: h.signed, error: null }) }) },
  },
}));

import { attachCandidatePhoto, listCandidatePhotos, detachCandidatePhoto } from './casting';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const P = '33333333-3333-4333-8333-333333333333';

beforeEach(() => { h.inserted = []; h.insertError = null; h.selectData = []; h.signed = []; h.deletes = []; h.insertGate = null; });

describe('candidate photos', () => {
  it('attaches with the project, candidate and media ids', async () => {
    await attachCandidatePhoto(P, A, B);
    expect(h.inserted).toEqual([{ project_id: P, candidate_id: A, media_id: B }]);
  });
  it('refuses a non-uuid before the round trip', async () => {
    await expect(attachCandidatePhoto(P, 'x', B)).rejects.toThrow('Pick a candidate');
  });
  it('says plainly when the photo is already attached', async () => {
    h.insertError = { code: '23505', message: 'dup' };
    await expect(attachCandidatePhoto(P, A, B)).rejects.toThrow('already on this candidate');
  });
  it('detaches by candidate and media', async () => {
    h.selectData = [{ media_id: B }];
    await detachCandidatePhoto(A, B);
    expect(h.deletes).toEqual([['candidate_id', A], ['media_id', B]]);
  });
  it('groups photos by candidate with signed or external urls', async () => {
    h.selectData = [
      { candidate_id: A, media_id: B, media: { title: 'Headshot', storage_path: 'p/a.png', external_url: null } },
      { candidate_id: A, media_id: P, media: { title: 'Ext', storage_path: null, external_url: 'https://x.test/i.jpg' } },
    ];
    h.signed = [{ path: 'p/a.png', signedUrl: 'https://signed/a', error: null }];
    const out = await listCandidatePhotos(P);
    expect(out[A].map((x) => x.url)).toEqual(['https://signed/a', 'https://x.test/i.jpg']);
  });
});

describe('shared reads', () => {
  it('two shortlists asking at once make one read; a detach makes the next one fresh', async () => {
    const { forgetSharedReads } = await import('./casting');
    forgetSharedReads();
    h.selectData = [];
    const [a, b] = [listCandidatePhotos(P), listCandidatePhotos(P)];
    expect(a).toBe(b);
    await a;
    h.selectData = [{ media_id: B }];
    await detachCandidatePhoto(A, B);
    expect(listCandidatePhotos(P)).not.toBe(a);
  });
  it('a read that starts while an attach is in flight is not served after it lands', async () => {
    const { forgetSharedReads } = await import('./casting');
    forgetSharedReads();
    let land!: () => void;
    h.insertGate = new Promise<void>((r) => { land = r; });
    const attaching = attachCandidatePhoto(P, A, B);
    // Another shortlist mounts mid-attach and reads the pre-attach list.
    const during = listCandidatePhotos(P);
    await during;
    land();
    await attaching;
    // The reload after the attach must re-read, not reuse the mid-flight answer.
    expect(listCandidatePhotos(P)).not.toBe(during);
  });
});
