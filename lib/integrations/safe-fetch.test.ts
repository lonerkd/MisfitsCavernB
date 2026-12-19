import { describe, expect, it, vi } from 'vitest';
import { checkedUrl, fetchPublicPage, guardedLookup, isInternalAddress } from './safe-fetch';

const resolveTo = (...addresses: string[]) => vi.fn(async () => addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }))) as never;

describe('isInternalAddress', () => {
  it('refuses private, loopback, link-local and mapped addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(isInternalAddress(ip)).toBe(true);
    }
    expect(isInternalAddress('93.184.216.34')).toBe(false);
    expect(isInternalAddress('2606:4700::1111')).toBe(false);
  });
  it('reads IPv4 carried inside IPv6 however it is written', () => {
    // The URL parser writes [::ffff:127.0.0.1] as [::ffff:7f00:1]; the compatible, SIIT, NAT64 and 6to4 forms reach IPv4 too.
    for (const ip of ['::ffff:7f00:1', '::ffff:a00:1', '::7f00:1', '::127.0.0.1', '::ffff:0:7f00:1', '0:0:0:0:0:ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::', 'fe80::1%eth0', '::']) {
      expect(isInternalAddress(ip), ip).toBe(true);
    }
    expect(isInternalAddress('::ffff:5db8:d822')).toBe(false);
    expect(isInternalAddress('::ffff:93.184.216.34')).toBe(false);
  });
});

describe('checkedUrl', () => {
  it('lets a public https page through', async () => {
    expect((await checkedUrl('https://example.com/a', resolveTo('93.184.216.34')))?.hostname).toBe('example.com');
  });
  it('refuses http, other ports, credentials, internal names and hosts that resolve inside', async () => {
    const pub = resolveTo('93.184.216.34');
    expect(await checkedUrl('http://example.com', pub)).toBeNull();
    expect(await checkedUrl('https://example.com:8443', pub)).toBeNull();
    expect(await checkedUrl('https://u:p@example.com', pub)).toBeNull();
    expect(await checkedUrl('https://localhost/', pub)).toBeNull();
    expect(await checkedUrl('https://169.254.169.254/latest', pub)).toBeNull();
    expect(await checkedUrl('https://sneaky.example/', resolveTo('93.184.216.34', '10.0.0.5'))).toBeNull();
  });
});

describe('fetchPublicPage', () => {
  const page = (status: number, headers: Record<string, string>, body = '') => new Response(status >= 300 && status < 400 ? null : body, { status, headers });

  it('follows a redirect only to another public address', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(page(301, { location: 'https://example.com/final' }))
      .mockResolvedValueOnce(page(200, { 'content-type': 'text/html' }, '<title>Final</title>'));
    const got = await fetchPublicPage('https://example.com/start', { userAgent: 'x', fetcher, resolve: resolveTo('93.184.216.34') });
    expect(got).toEqual({ url: 'https://example.com/final', html: '<title>Final</title>' });

    const toInside = vi.fn().mockResolvedValueOnce(page(302, { location: 'https://127.0.0.1/admin' }));
    expect(await fetchPublicPage('https://example.com/start', { userAgent: 'x', fetcher: toInside, resolve: resolveTo('93.184.216.34') })).toBeNull();
  });

  it('reads HTML only', async () => {
    const fetcher = vi.fn().mockResolvedValue(page(200, { 'content-type': 'application/pdf' }, '%PDF'));
    expect(await fetchPublicPage('https://example.com/a.pdf', { userAgent: 'x', fetcher, resolve: resolveTo('93.184.216.34') })).toBeNull();
  });
});

describe('checkedUrl with an IPv6 address', () => {
  it('refuses a loopback written as a mapped IPv6 literal', async () => {
    expect(await checkedUrl('https://[::ffff:127.0.0.1]/')).toBeNull();
    expect(await checkedUrl('https://[::ffff:7f00:1]/')).toBeNull();
    expect(await checkedUrl('https://[::7f00:1]/')).toBeNull();
  });
});

describe('guardedLookup', () => {
  it('refuses at connection time a name that resolves inside', async () => {
    const err = await new Promise<NodeJS.ErrnoException | null>((done) => guardedLookup('localhost', {}, (e) => done(e)));
    expect(err?.code).toBe('EREFUSED');
  });
});
