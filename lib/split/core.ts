// Split screen, pure: the messages panes exchange, the layout in the URL, and
// the surfaces a pane can show. No DOM, so it's testable anywhere.

import { PRODUCTION_VIEW_GROUP, type ProductionView, type StudioSection, type StudioTab } from '@/lib/os/progress';
import { placeShown, sectionOfView, STUDIO_SECTION_LABELS } from '@/lib/os/studio-sections';
import type { PackShape } from '@/lib/os/pack-shape';

export const SPLIT_KEY = 'mcSplit';

export type SplitMessage =
  /** The pane's page changed (so a reload restores it, and the bar can name it). */
  | { type: 'navigated'; href: string; title: string }
  /** The script's caret is in this scene (null: before the first heading). */
  | { type: 'scene'; scriptId: string; sceneId: string | null }
  /** Take the script to this scene (and to a cut note's line in it). `focus: false` moves the caret and scrolls without taking keyboard focus from the pane that asked (a scene selection, not an explicit "Open in script"). */
  | { type: 'open-scene'; scriptId: string; sceneId: string; noteId?: string; focus?: boolean }
  /** Open this script in the editor pane. Identity sync, like the project: relayed whether or not the panes are linked. */
  | { type: 'open-script'; scriptId: string }
  /** A global chord pressed inside a pane, where there is no search or shortcuts panel of its own: the split page opens it. `map`/`project` are the island's switching verbs (Caps+0 / Caps+Tab), answered by the split island. */
  | { type: 'chord'; id: 'palette' | 'help' | 'map' | 'project' }
  /** Open this page in the OTHER pane (a tile or link in one pane brings its tool up beside it, whether or not the panes are linked). */
  | { type: 'open-beside'; href: string }
  /** A field in this pane took or lost focus: on a phone the split frame's chrome steps aside for the keyboard. */
  | { type: 'typing'; typing: boolean };

export function isSplitMessage(data: unknown): data is SplitMessage {
  if (!data || typeof data !== 'object' || !(data as Record<string, unknown>)[SPLIT_KEY]) return false;
  const d = data as Record<string, unknown>;
  const str = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length < 2000;
  switch (d.type) {
    case 'navigated': return str(d.href) && typeof d.title === 'string';
    case 'scene': return str(d.scriptId) && (d.sceneId === null || str(d.sceneId));
    case 'open-scene': return str(d.scriptId) && str(d.sceneId) && (d.noteId === undefined || str(d.noteId)) && (d.focus === undefined || typeof d.focus === 'boolean');
    case 'open-script': return str(d.scriptId);
    case 'chord': return d.id === 'palette' || d.id === 'help' || d.id === 'map' || d.id === 'project';
    case 'open-beside': return str(d.href) && safePanePath(d.href as string, '') !== '';
    case 'typing': return typeof d.typing === 'boolean';
    default: return false;
  }
}

/** A scene one pane asked the other to attend to, and when it asked. */
export interface SceneAttention { scriptId: string; sceneId: string; at: number }

/**
 * Is this `scene` message just the editor answering our own `open-scene`?
 * Two-way attention must not bounce: the Studio selects a scene, the editor
 * moves its caret there and reports that scene back, and the Studio must
 * recognise its own echo (and consume the token) rather than treat it as a
 * fresh move. The token expires, so a genuine later return to the same
 * scene — after the editor never answered, say because the panes were
 * unlinked — is not swallowed.
 */
export function isEcho(
  pending: SceneAttention | null | undefined,
  msg: { scriptId: string; sceneId: string | null },
  now: number,
  ttlMs = 5000,
): boolean {
  if (!pending || msg.sceneId === null) return false;
  if (pending.scriptId !== msg.scriptId || pending.sceneId !== msg.sceneId) return false;
  return now - pending.at <= ttlMs;
}

/** Only this site's pages, never the split itself (no frames within frames). */
export function safePanePath(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  let path = raw.trim();
  try { path = decodeURIComponent(path); } catch { return fallback; }
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return fallback;
  if (/^\/split(?:[/?#]|$)/.test(path) || /[\u0000-\u001f]/.test(path)) return fallback;
  // Judge the path the browser will load: dot segments (`/a/../split`, `/%2e%2e/split`)
  // and backslashes collapse to `/split` only once resolved.
  const base = 'http://split.invalid';
  let resolved: URL;
  try { resolved = new URL(path, base); } catch { return fallback; }
  if (resolved.origin !== base || /^\/split(?:\/|$)/.test(resolved.pathname)) return fallback;
  return path;
}

export type Orientation = 'row' | 'column';

export interface SplitLayout {
  a: string;
  b: string;
  orientation: Orientation;
  /** Share of the first pane, 0.2–0.8. */
  ratio: number;
  linked: boolean;
}

export const DEFAULT_LAYOUT: SplitLayout = { a: '/editor', b: '/studio?tab=story&section=scenes', orientation: 'row', ratio: 0.5, linked: true };

export const clampRatio = (r: number) => (Number.isFinite(r) ? Math.min(0.8, Math.max(0.2, r)) : 0.5);

export function layoutFromSearch(search: string, fallback: SplitLayout = DEFAULT_LAYOUT): SplitLayout {
  const q = new URLSearchParams(search);
  return {
    a: safePanePath(q.get('a'), fallback.a),
    b: safePanePath(q.get('b'), fallback.b),
    orientation: q.get('o') === 'column' ? 'column' : q.get('o') === 'row' ? 'row' : fallback.orientation,
    ratio: q.has('r') ? clampRatio(Number(q.get('r'))) : fallback.ratio,
    linked: q.has('link') ? q.get('link') !== '0' : fallback.linked,
  };
}

export function layoutToSearch(l: SplitLayout): string {
  const q = new URLSearchParams({ a: l.a, b: l.b, o: l.orientation, r: l.ratio.toFixed(2), link: l.linked ? '1' : '0' });
  return `?${q.toString()}`;
}

/** Surfaces a pane can switch to. */
export interface Surface { id: string; label: string; group: 'Write' | 'Studio' | 'Project' | 'Suite'; href: string }

// The Studio entries follow the six tabs in order and carry the rail's section
// names (Home, Write, Library, Prep, Post, Release), with the scene tools people
// pair beside the script named individually. Ids are the tab ids.
export const SURFACES: Surface[] = [
  { id: 'script', label: 'Script', group: 'Write', href: '/editor' },
  { id: 'overview', label: 'Home', group: 'Studio', href: '/studio?tab=overview' },
  { id: 'story', label: 'Write', group: 'Studio', href: '/studio?tab=story' },
  { id: 'characters', label: 'Characters', group: 'Studio', href: '/studio?tab=story&section=characters' },
  { id: 'scenes', label: 'Scenes', group: 'Studio', href: '/studio?tab=story&section=scenes' },
  { id: 'breakdown', label: 'Breakdown', group: 'Studio', href: '/studio?tab=production&view=breakdown' },
  { id: 'library', label: 'Library', group: 'Studio', href: '/studio?tab=library' },
  { id: 'soundtrack', label: 'Sound', group: 'Studio', href: '/studio?tab=library&section=sound' },
  { id: 'production', label: 'Prep', group: 'Studio', href: '/studio?tab=production' },
  { id: 'readiness', label: 'Readiness', group: 'Studio', href: '/studio?tab=production&view=readiness' },
  { id: 'schedule', label: 'Schedule', group: 'Studio', href: '/studio?tab=production&view=schedule' },
  { id: 'onset', label: 'On set', group: 'Studio', href: '/studio?tab=production&view=onset' },
  { id: 'post', label: 'Post', group: 'Studio', href: '/studio?tab=post' },
  { id: 'share', label: 'Release', group: 'Studio', href: '/studio?tab=share' },
  { id: 'projects', label: 'Projects', group: 'Project', href: '/projects' },
  { id: 'lounge', label: 'Lounge', group: 'Suite', href: '/lounge' },
  { id: 'jobs', label: 'Jobs', group: 'Suite', href: '/jobs' },
  { id: 'crew', label: 'Crew', group: 'Suite', href: '/crew' },
];

/** The project a path belongs to: its own page (/projects/<id>), or a ?project=<id> in the query. */
export function projectOf(href: string): string | null {
  const [path, query = ''] = href.split(/#/)[0].split('?');
  const m = /^\/projects\/([^/]+)\/?$/.exec(path);
  if (m) return decodeURIComponent(m[1]);
  return new URLSearchParams(query).get('project');
}

/** Surfaces that work inside the active project without naming it in their address (they follow the project switch by themselves). */
export function followsActiveProject(href: string): boolean {
  const s = surfaceOf(href);
  return !!s && (s.group === 'Write' || s.group === 'Studio' || s.id === 'lounge');
}

/** The surfaces a pane can show: the suite's, plus this project's own page when either pane is on a project. */
export function surfacesFor(projectId: string | null, shape?: PackShape): Surface[] {
  const base = shape ? SURFACES.filter((x) => surfaceShown(shape, x)) : SURFACES;
  return projectId ? [{ id: 'project', label: 'This project', group: 'Project', href: `/projects/${projectId}` }, ...base] : base;
}

/** Does the project's pack show the Studio place this surface opens? Surfaces outside the Studio always show. */
function surfaceShown(shape: PackShape, surface: Surface): boolean {
  if (surface.group !== 'Studio') return true;
  const q = new URLSearchParams(surface.href.split('?')[1] ?? '');
  const tab = q.get('tab') as StudioTab | null;
  return placeShown(shape, { kind: 'studio', tab: tab ?? undefined, view: (q.get('view') as ProductionView | null) ?? undefined, section: (q.get('section') as StudioSection | null) ?? undefined });
}

/** The surface a path is on (most specific match), or null. */
export function surfaceOf(href: string): Surface | null {
  if (/^\/projects\/[^/?#]+\/?(?:[?#]|$)/.test(href)) return { id: 'project', label: 'This project', group: 'Project', href: href.split(/[?#]/)[0] };
  const [path, query = ''] = href.split('?');
  const q = new URLSearchParams(query);
  let best: Surface | null = null;
  let bestScore = -1;
  for (const s of SURFACES) {
    const [sp, sq = ''] = s.href.split('?');
    if (path !== sp && !(sp !== '/' && path.startsWith(`${sp}/`))) continue;
    const want = new URLSearchParams(sq);
    let ok = true;
    let score = path === sp ? 1 : 0;
    want.forEach((v, k) => { if (q.get(k) === v) score += 2; else ok = false; });
    // Old links: the Scenes tab is Story § Scenes now; story/world in Production is the Story tab.
    if (!ok && s.id === 'story' && q.get('tab') === 'production' && (q.get('view') === 'story' || q.get('view') === 'world')) { ok = true; score += 3; }
    if (!ok && s.id === 'scenes' && q.get('tab') === 'scenes') { ok = true; score += 3; }
    // The breakdown was a Story section Dec 10–12; a pane kept from then still names it.
    if (!ok && s.id === 'breakdown' && q.get('tab') === 'story' && q.get('section') === 'breakdown') { ok = true; score += 3; }
    if (ok && score > bestScore) { best = s; bestScore = score; }
  }
  // The Production tab holds several sections: an unlisted tool is named by its own (Money is Office, not Prep).
  if (best?.id === 'production') {
    const view = q.get('view') ?? '';
    const section = q.get('section') === 'print' ? 'office' : Object.prototype.hasOwnProperty.call(PRODUCTION_VIEW_GROUP, view) ? sectionOfView(view as ProductionView) : null;
    if (section) return { ...best, label: STUDIO_SECTION_LABELS[section] };
  }
  return best;
}

/** What to open beside a page when splitting from it: the tool people use next to it. */
export function companionOf(href: string): string {
  const path = href.split(/[?#]/)[0];
  // A project's page: the script, its natural partner.
  if (/^\/projects\/[^/]+\/?$/.test(path)) return '/editor';
  const s = surfaceOf(href);
  if (!s) return '/editor';
  switch (s.id) {
    case 'script': return '/studio?tab=story&section=scenes';
    case 'breakdown': return '/studio?tab=production&view=schedule';
    case 'schedule': return '/studio?tab=production&view=breakdown';
    case 'readiness': return '/studio?tab=production&view=schedule';
    case 'onset': return '/studio?tab=production&view=schedule';
    case 'soundtrack': return '/editor';
    default: return '/editor';
  }
}

/** The tool a project's phase works in most, to open beside the project page ("Two panes"). */
export function phasePartner(phase: string): string {
  switch (phase) {
    case 'pre-production': return '/studio?tab=production&view=breakdown';
    case 'production': return '/studio?tab=production&view=onset';
    case 'post-production': return '/studio?tab=post';
    case 'delivery': return '/studio?tab=post';
    default: return '/editor';
  }
}

/** A project's page in the first pane and the tool its phase works in beside it. */
export function projectPairSearch(projectId: string, phase: string, remembered?: string | null): string {
  return layoutToSearch({ ...DEFAULT_LAYOUT, a: `/projects/${projectId}`, b: remembered || phasePartner(phase), ratio: 0.5, linked: true });
}
