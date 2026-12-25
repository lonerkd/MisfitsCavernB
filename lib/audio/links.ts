/** Links between the editor and the Sound room (Library § Sound). The editor already opens a scene from `?script=<id>&scene=<id>`. */

export const SOUND_TABS = ['scenes', 'search', 'library'] as const;
export type SoundTab = (typeof SOUND_TABS)[number];

/** The editor, at a scene of a script (the format the Studio uses too). Without a script id there is nowhere to go: null. */
export function editorSceneHref(scriptId: string | null | undefined, sceneId: string | null | undefined): string | null {
  if (!scriptId) return null;
  return `/editor?script=${encodeURIComponent(scriptId)}${sceneId ? `&scene=${encodeURIComponent(sceneId)}` : ''}`;
}

/** The editor reading a script aloud from a scene (`&read=1`), its Sound panel open: that is where the read pauses and stops. */
export function editorReadHref(scriptId: string | null | undefined, sceneId: string | null | undefined): string | null {
  const scene = sceneId ? editorSceneHref(scriptId, sceneId) : null;
  return scene && `${scene}&panel=audio&read=1`;
}

/** The Sound room in the Library, on one of its inner tabs (`&sound=`; the old `/soundtrack?tab=` address redirects here). */
export const soundHref = (tab: SoundTab): string => `/studio?tab=library&section=sound&sound=${tab}`;

/** The tab a `&sound=` value names, or the fallback when it names none. */
export function parseSoundTab(value: string | null | undefined, fallback: SoundTab = 'scenes'): SoundTab {
  return (SOUND_TABS as readonly string[]).includes(value ?? '') ? (value as SoundTab) : fallback;
}
