import { describe, expect, it } from 'vitest';
import { CRAWL_DISALLOW, publicRobots } from './robots';

describe('robots.txt', () => {
  it('welcomes every crawler to the public pages and points at the sitemap', () => {
    const r = publicRobots('https://misfitscavern.com/');
    expect(r.sitemap).toBe('https://misfitscavern.com/sitemap.xml');
    expect(r.rules).toEqual([expect.objectContaining({ userAgent: '*', allow: '/' })]);
  });

  it('keeps crawlers off signed-in areas, share links and APIs, but not the public pages', () => {
    const blocked = (path: string) => CRAWL_DISALLOW.some((d) => path.startsWith(d));
    for (const p of ['/api/links', '/studio', '/admin/users', '/s/tok', '/p/tok', '/portfolio/manage', '/auth']) expect(blocked(p), p).toBe(true);
    for (const p of ['/', '/portfolios', '/u/sam', '/showcase', '/privacy', '/terms']) expect(blocked(p), p).toBe(false);
  });
});
