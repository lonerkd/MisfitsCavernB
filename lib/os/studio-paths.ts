import { STUDIO_SECTION_IDS, addressToolKey, sectionHome, sectionTools, studioSectionOf, type StudioSectionId } from './studio-sections';

/**
 * Path addresses for the Studio: `/studio/<section>/<tool>` (3.75 item 3b). The query address (`/studio?tab=…&view=…&section=…`)
 * stays the format everything inside the suite emits and reads; a path address is rewritten to it at the URL boundary
 * (`app/(suite)/studio/[section]/[[...tool]]/page.tsx`), so a person can type or share the short form.
 */

/** A tool's path segment: the part of its key after the last colon ("production:readiness" → "readiness"). */
export function toolSlug(key: string): string {
  return key.slice(key.lastIndexOf(':') + 1);
}

export function isStudioSectionId(s: string): s is StudioSectionId {
  return (STUDIO_SECTION_IDS as readonly string[]).includes(s);
}

/** `/studio/prep/readiness`; with no tool, `/studio/prep`; Home is `/studio`. */
export function studioPath(section: StudioSectionId, toolKey?: string | null): string {
  if (section === 'home') return '/studio';
  return toolKey ? `/studio/${section}/${toolSlug(toolKey)}` : `/studio/${section}`;
}

export interface StudioQueryAddress { tab: string; view?: string; section?: string }

/** The query address a path means, or null when the section or tool is unknown. A bare section opens its own home. */
export function resolveStudioPath(sectionSlug: string, tool?: string | null): StudioQueryAddress | null {
  if (!isStudioSectionId(sectionSlug)) return null;
  if (!tool) return sectionHome(sectionSlug);
  const hit = sectionTools(sectionSlug).find((t) => toolSlug(t.key) === tool);
  if (!hit) return null;
  return { tab: hit.tab, ...(hit.view ? { view: hit.view } : {}), ...(hit.section ? { section: hit.section } : {}) };
}

/** The query string for a resolved path address, carrying over any other parameters (project, script, …). */
export function pathAddressQuery(addr: StudioQueryAddress, rest: Record<string, string | string[] | undefined> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(rest)) {
    if (k === 'tab' || k === 'view' || k === 'section') continue;
    for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, one);
  }
  q.set('tab', addr.tab);
  if (addr.view) q.set('view', addr.view);
  if (addr.section) q.set('section', addr.section);
  return q.toString();
}

/**
 * The link for a Studio address: the short path (`/studio/prep/schedule`) when the address names a tool and the path reads back to
 * the same place, otherwise the query address. `project` rides along as a query parameter, and a link with an `anchor` keeps the query address (the path redirect drops a `#fragment`).
 */
export function studioAddressHref(address: StudioQueryAddress, opts: { project?: string | null; anchor?: string | null } = {}): string {
  const tail = opts.anchor ? `#${opts.anchor}` : '';
  const asQuery = () => `/studio?tab=${address.tab}${address.view ? `&view=${address.view}` : ''}${address.section ? `&section=${address.section}` : ''}${opts.project ? `&project=${encodeURIComponent(opts.project)}` : ''}${tail}`;
  const key = addressToolKey(address as Parameters<typeof addressToolKey>[0]);
  const project = opts.project ? `?project=${encodeURIComponent(opts.project)}` : '';
  // A path address is rewritten by a server redirect, which drops the #fragment: a link that opens on a part of the page keeps the query address.
  if (opts.anchor) return asQuery();
  if (!key) return `/studio${project}`;
  const section = studioSectionOf(address as Parameters<typeof studioSectionOf>[0]);
  const back = resolveStudioPath(section, toolSlug(key));
  if (!back || back.tab !== address.tab || (back.view ?? null) !== (address.view ?? null) || (back.section ?? null) !== (address.section ?? null)) return asQuery();
  return `${studioPath(section, key)}${project}`;
}
