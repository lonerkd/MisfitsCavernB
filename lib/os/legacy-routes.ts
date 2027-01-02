// Addresses the suite used to serve as pages of their own, and where they land
// now. The proxy answers them with a real redirect (one step, session cookies
// kept), the way it answers the old home addresses: a redirect() in the page
// would stream first and land as a second full page load. Pure, so the mapping
// is unit-tested without a request.

import { SOUND_TABS } from '@/lib/audio/links';

/** A path segment decoded once; a malformed escape keeps the raw segment. */
function safeDecode(segment: string): string {
  try { return decodeURIComponent(segment); } catch { return segment; }
}

/**
 * The Studio address an old route means, or null when `pathname` is not one.
 * Sound folded into the Library (owner, 2026-12-10): `/soundtrack?tab=X`
 * lands on Library § Sound with X as its inner tab (`&sound=X`); a tab that
 * names no room is dropped, and every other param rides along — except the
 * ones the new address owns (`tab`, `section`), which never leak through.
 * The bare world page lands on Story § World with its project selected, and
 * the old pitch board page on Library § Pitch, where its editor now lives
 * (3.66 d).
 */
export function legacyRouteTarget(pathname: string, search: URLSearchParams): string | null {
  if (pathname === '/soundtrack') {
    const asked = search.get('tab');
    const sound = asked && (SOUND_TABS as readonly string[]).includes(asked) ? asked : search.get('sound');
    const out = new URLSearchParams({ tab: 'library', section: 'sound' });
    if (sound) out.set('sound', sound);
    search.forEach((v, k) => { if (k !== 'tab' && k !== 'section' && k !== 'sound') out.append(k, v); });
    return `/studio?${out.toString()}`;
  }
  const page = /^\/projects\/([^/]+)\/(world|pitch)\/?$/.exec(pathname);
  if (page) {
    let id = page[1];
    id = safeDecode(id);
    const out = page[2] === 'world'
      ? new URLSearchParams({ project: id, tab: 'story', view: 'world' })
      : new URLSearchParams({ project: id, tab: 'library', section: 'pitch' });
    search.forEach((v, k) => { if (k !== 'project' && k !== 'tab' && k !== 'view' && k !== 'section') out.append(k, v); });
    return `/studio?${out.toString()}`;
  }
  return null;
}
