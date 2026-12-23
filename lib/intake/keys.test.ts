import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { intakeKey } from './keys';

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
const key = async (raw: string) => (await intakeKey(raw))?.key;

describe('intakeKey', () => {
  it('keys a URL as ik1:url: plus the SHA-256 of the canonical form', async () => {
    const got = await intakeKey('https://example.com/a?b=1#c');
    expect(got).toEqual({
      kind: 'url',
      raw: 'https://example.com/a?b=1#c',
      canonical: 'https://example.com/a?b=1#c',
      key: `ik1:url:${sha('https://example.com/a?b=1#c')}`,
      flags: [],
    });
  });

  it('keys a note as ik1:note:', async () => {
    const got = await intakeKey('Call the location owner');
    expect(got).toMatchObject({ kind: 'note', flags: [], key: `ik1:note:${sha('Call the location owner')}` });
  });

  it('keeps the raw input verbatim and trims only the compared form', async () => {
    const raw = ' \t\n https://example.com/a \r\n';
    const got = await intakeKey(raw);
    expect(got).toMatchObject({ kind: 'url', raw, canonical: 'https://example.com/a' });
    expect(got?.key).toBe(await key('https://example.com/a'));
  });

  it('leaves whitespace inside a note alone', async () => {
    expect(await key('a  b')).not.toBe(await key('a b'));
    expect(await key('a\r\nb')).not.toBe(await key('a\nb'));
  });

  it.each(['', '   ', '\n\t', '\u00a0'])('has no key for empty input %j', async (raw) => {
    expect(await intakeKey(raw)).toBeNull();
  });

  it('treats NFC-equivalent text as the same, and keeps each raw', async () => {
    const composed = 'caf\u00e9';
    const decomposed = 'cafe\u0301';
    expect(await key(decomposed)).toBe(await key(composed));
    expect((await intakeKey(decomposed))?.raw).toBe(decomposed);
    expect(await key(`https://example.com/${decomposed}`)).toBe(await key(`https://example.com/${composed}`));
  });

  it.each([
    ['\ufb01le', 'file'],
    ['x\u00b2', 'x2'],
    ['\uff21', 'A'],
  ])('does not apply NFKC: %j is not %j', async (a, b) => {
    expect(await key(a)).not.toBe(await key(b));
  });

  it.each([
    ['http://example.com/a', 'https://example.com/a'],
    ['Scene notes', 'scene notes'],
    ['https://example.com/A', 'https://example.com/a'],
    // No rewriting or stripping rule has been decided, so none is applied.
    ['https://example.com', 'https://example.com/'],
    ['https://example.com/a', 'https://example.com/a/'],
    ['https://example.com:443/a', 'https://example.com/a'],
    ['https://example.com/a?utm_source=x', 'https://example.com/a'],
    ['https://example.com/a#top', 'https://example.com/a'],
    ['HTTPS://Example.com/a', 'https://example.com/a'],
  ])('keeps %j and %j distinct', async (a, b) => {
    expect(await key(a)).not.toBe(await key(b));
  });

  it.each([
    'http://',
    'https:///path',
    'https:/example.com',
    'https:example.com',
    'http://[::1',
    'https://example.com:99999',
    'https://\\example.com',
    'https://?q=1',
  ])('makes the malformed URL %j a flagged note', async (raw) => {
    expect(await intakeKey(raw)).toMatchObject({ kind: 'note', flags: ['malformed_url'], key: `ik1:note:${sha(raw)}` });
  });

  it.each(['see https://example.com today', 'https://example.com is the one', 'www.example.com', 'mailto:a@example.com', 'http status codes'])(
    'reads %j as a plain note', async (raw) => {
      expect(await intakeKey(raw)).toMatchObject({ kind: 'note', flags: [] });
    });

  it('keeps the URL and note key spaces apart', async () => {
    expect(await key('https://example.com')).toMatch(/^ik1:url:[0-9a-f]{64}$/);
    expect(await key('example.com')).toMatch(/^ik1:note:[0-9a-f]{64}$/);
  });

  it('takes no scope: the key hashes the canonical form alone', async () => {
    expect(intakeKey).toHaveLength(1);
    expect(await key('x')).toBe(`ik1:note:${sha('x')}`);
  });
});
