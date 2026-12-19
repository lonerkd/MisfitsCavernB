import type { MetadataRoute } from 'next';

/** Signed-in areas, share links (the token in the address is the secret) and APIs: never worth a crawler's visit. */
export const CRAWL_DISALLOW = [
  '/api/', '/auth', '/admin', '/editor', '/lounge', '/studio', '/projects', '/crew', '/jobs', '/portfolio$', '/portfolio/', '/profile',
  '/settings', '/soundtrack', '/cavern', '/split', '/welcome', '/today', '/hub', '/community', '/call', '/cast',
  '/p/', '/s/', '/b/', '/shared/', '/review', '/sign', '/m/',
];

export function publicRobots(base: string): MetadataRoute.Robots {
  const root = base.replace(/\/$/, '');
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: CRAWL_DISALLOW }],
    sitemap: `${root}/sitemap.xml`,
  };
}
