import { studioAnchor, studioTabFor, type Place } from './progress';

/**
 * The link a Place opens. Lives beside `progress.ts`, not in it, so the Studio's short paths (`studio-paths`, which reads
 * `studio-sections`, which reads `progress`) can be used here without a circular import.
 */
export function placeHref(place: Place, projectId: string): string {
  if (place.kind === 'hub') return `/projects/${projectId}${place.anchor ? `#${place.anchor}` : ''}`;
  if (place.kind === 'studio') {
    const project = projectId ? `&project=${encodeURIComponent(projectId)}` : '';
    return `/studio?tab=${studioTabFor(place.tab, place.view)}${place.view ? `&view=${place.view}` : ''}${place.section ? `&section=${place.section}` : ''}${project}${studioAnchor(place) ? `#${studioAnchor(place)}` : ''}`;
  }
  return place.path;
}
