import { describe, expect, it } from 'vitest';
import { coverUrlFor, type CoverCandidate } from './cover';

const ORIGIN = 'https://misfitscavern.com';
const base: CoverCandidate = {
  id: 'media-1',
  kind: 'image',
  storagePath: null,
  externalUrl: null,
  shared: false,
  lifecycle: 'working',
  hiddenAt: null,
  projectVisibility: 'private',
};
const upload = (patch: Partial<CoverCandidate> = {}): CoverCandidate => ({
  ...base, storagePath: 'proj/still.jpg', ...patch,
});
const linked = (patch: Partial<CoverCandidate> = {}): CoverCandidate => ({
  ...base, externalUrl: 'https://images.example.com/still.jpg', ...patch,
});

describe('a cover from the Library', () => {
  it('uses a linked https image as-is, whatever the project sharing', () => {
    expect(coverUrlFor(linked(), ORIGIN)).toEqual({ url: 'https://images.example.com/still.jpg', reason: null, note: null });
    expect(coverUrlFor(linked({ projectVisibility: 'public', shared: true }), ORIGIN).url)
      .toBe('https://images.example.com/still.jpg');
  });

  it('refuses a linked image that is not https, and says why', () => {
    for (const externalUrl of ['http://images.example.com/still.jpg', 'javascript:alert(1)', 'not a url']) {
      const choice = coverUrlFor(linked({ externalUrl }), ORIGIN);
      expect(choice.url).toBeNull();
      expect(choice.reason).toBe('not-https');
      expect(choice.note).toMatch(/https/);
    }
  });

  it('gives a published upload from a link or public project its stable /m/ address', () => {
    for (const projectVisibility of ['link', 'public']) {
      expect(coverUrlFor(upload({ shared: true, projectVisibility }), ORIGIN))
        .toEqual({ url: `${ORIGIN}/m/media-1`, reason: null, note: null });
    }
    // A trailing slash on the origin never doubles.
    expect(coverUrlFor(upload({ shared: true, projectVisibility: 'public' }), `${ORIGIN}/`).url)
      .toBe(`${ORIGIN}/m/media-1`);
  });

  it('refuses an unpublished upload, even from a public project', () => {
    const choice = coverUrlFor(upload({ shared: false, projectVisibility: 'public' }), ORIGIN);
    expect(choice).toMatchObject({ url: null, reason: 'unpublished' });
    expect(choice.note).toMatch(/publish/i);
  });

  it('refuses a published upload whose project is private or team-only', () => {
    for (const projectVisibility of ['private', 'team', null, undefined, 'something-else']) {
      const choice = coverUrlFor(upload({ shared: true, projectVisibility }), ORIGIN);
      expect(choice).toMatchObject({ url: null, reason: 'private-project' });
      expect(choice.note).toMatch(/link-only or public/);
    }
  });

  it('names the first thing to fix when an upload is unpublished and its project is private', () => {
    expect(coverUrlFor(upload(), ORIGIN).reason).toBe('unpublished');
  });

  it('refuses anything that is not an image', () => {
    for (const kind of ['video', 'audio', 'document', 'link', 'note']) {
      const choice = coverUrlFor(upload({ kind, shared: true, projectVisibility: 'public' }), ORIGIN);
      expect(choice).toMatchObject({ url: null, reason: 'not-image' });
    }
    expect(coverUrlFor(linked({ kind: 'video' }), ORIGIN).reason).toBe('not-image');
  });

  it('refuses an archived image before the publishing rules (archiving unpublishes)', () => {
    const choice = coverUrlFor(upload({ lifecycle: 'archived', shared: false, projectVisibility: 'public' }), ORIGIN);
    expect(choice).toMatchObject({ url: null, reason: 'archived' });
    expect(coverUrlFor(linked({ lifecycle: 'archived' }), ORIGIN).reason).toBe('archived');
  });

  it('refuses a hidden image, upload or linked', () => {
    const hiddenAt = '2026-12-01T00:00:00Z';
    expect(coverUrlFor(upload({ hiddenAt, shared: true, projectVisibility: 'public' }), ORIGIN))
      .toMatchObject({ url: null, reason: 'hidden' });
    expect(coverUrlFor(linked({ hiddenAt }), ORIGIN).reason).toBe('hidden');
  });

  it('prefers the upload when an item somehow has both a file and a link', () => {
    const both = upload({ externalUrl: 'https://images.example.com/still.jpg', shared: true, projectVisibility: 'link' });
    expect(coverUrlFor(both, ORIGIN).url).toBe(`${ORIGIN}/m/media-1`);
    // And the upload's rules still gate it: no falling back to the link.
    expect(coverUrlFor({ ...both, shared: false }, ORIGIN).reason).toBe('unpublished');
  });

  it('refuses an image with neither a file nor a link', () => {
    expect(coverUrlFor(base, ORIGIN)).toMatchObject({ url: null, reason: 'no-image' });
  });
});
