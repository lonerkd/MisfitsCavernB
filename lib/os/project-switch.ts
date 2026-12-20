'use client';

// One project verb (3.67 slice 5). The island's project row, the command
// palette, the phone's project sheet and the Studio header (which opens the
// island's row) all switch project the same way: the active project changes,
// and a page whose address names the old project is re-pointed at the new
// one, keeping its place. Nothing jumps elsewhere — switching is not opening.
//
// On /split the split page answers the switch instead (it re-points both
// panes together): the verb dispatches a cancelable event first, and the
// split page cancels it.

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { inPane } from '@/lib/split/pane';
import { useProject } from './hooks';
import type { Project } from './types';

/** Dispatched (cancelable) before a project switch; a page that cancels it has handled the switch itself. */
export const SWITCH_PROJECT_EVENT = 'mc-switch-project';

export interface SwitchProjectDetail { id: string }

/** The project an address names: its own page (/projects/<id>) or ?project=<id>. */
export function projectNamedBy(href: string): string | null {
  const [path, query = ''] = href.split('#')[0].split('?');
  const m = /^\/projects\/([^/?#]+)(?:\/|$)/.exec(path);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  }
  return new URLSearchParams(query).get('project');
}

/**
 * The same place in another project: the address with its project swapped,
 * or null when the address names no project (the page follows the active
 * project by itself) or already names this one.
 */
export function repointHref(href: string, toId: string): string | null {
  const from = projectNamedBy(href);
  if (!from || from === toId) return null;
  const [beforeHash, hash = ''] = href.split('#');
  const [path, query = ''] = beforeHash.split('?');
  const nextPath = path.replace(/^\/projects\/[^/?#]+/, `/projects/${encodeURIComponent(toId)}`);
  const q = new URLSearchParams(query);
  if (q.get('project') === from) q.set('project', toId);
  const qs = q.toString();
  return `${nextPath}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

/**
 * A pane that names no project but a script of one: `/editor?script=<id>` keeps the old project's script through a switch
 * (split screen showed another project's script, 3.83). Re-pointed at the plain editor it opens the active project's own.
 * Null when the address is not an editor with a script.
 */
export function dropScriptOnSwitch(href: string): string | null {
  const [beforeHash, hash = ''] = href.split('#');
  const [path, query = ''] = beforeHash.split('?');
  if (path !== '/editor') return null;
  const q = new URLSearchParams(query);
  if (!q.has('script')) return null;
  q.delete('script');
  const qs = q.toString();
  return `${path}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

/** Ask the page to handle a switch itself; true when nobody did (the caller switches). */
export function offerSwitch(id: string, target: Pick<Window, 'dispatchEvent'> = window): boolean {
  return target.dispatchEvent(new CustomEvent<SwitchProjectDetail>(SWITCH_PROJECT_EVENT, { detail: { id }, cancelable: true }));
}

/** The one way to switch project, for every switcher in the suite. */
export function useSwitchProject() {
  const { setActiveProject } = useProject();
  const router = useRouter();
  return useCallback((project: Project) => {
    if (!offerSwitch(project.id)) return; // the split page re-points both panes
    void setActiveProject(project);
    // In a split pane the split page hears the switch (the shared active
    // project) and re-points both panes together; moving this one here too
    // would race it.
    if (inPane()) return;
    const next = repointHref(window.location.pathname + window.location.search + window.location.hash, project.id);
    if (next) router.push(next);
  }, [setActiveProject, router]);
}
