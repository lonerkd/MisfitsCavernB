// The one list of script formats. Pure data, no imports, so the parser, the
// settings labels and the format validation all read the same place.
// Adding a format (say 'audio-play') is one entry here: the ScriptFormat type,
// the labels, the picker and `toProjectFormat`'s validation follow from it.

export const SCRIPT_FORMAT_REGISTRY = {
  screenplay: { label: 'Screenplay' },
  teleplay: { label: 'Teleplay' },
  'stage-play': { label: 'Stage Play' },
  treatment: { label: 'Treatment' },
  podcast: { label: 'Podcast Script' },
  'doc-outline': { label: 'Documentary Outline' },
  copy: { label: 'Copy' },
  'video-script': { label: 'YouTube / Video Script' },
  prose: { label: 'Article / Blog / Newsletter' },
  'game-script': { label: 'Game / Interactive Script' },
  lyrics: { label: 'Lyrics' },
} as const satisfies Record<string, { label: string }>;

export type ScriptFormat = keyof typeof SCRIPT_FORMAT_REGISTRY;

export const DEFAULT_SCRIPT_FORMAT: ScriptFormat = 'screenplay';

/** Every script format, in registry order. */
export const SCRIPT_FORMATS = Object.keys(SCRIPT_FORMAT_REGISTRY) as ScriptFormat[];

export function isScriptFormat(value: unknown): value is ScriptFormat {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SCRIPT_FORMAT_REGISTRY, value);
}

/** What a format's scripts start as, with the right article: "a screenplay", "an article / blog / newsletter", "lyrics", "copy". */
export function scriptsStartAs(label: string): string {
  const l = label.toLowerCase();
  if (l === 'lyrics' || l === 'copy') return l;
  return `${/^[aeiou]/.test(l) ? 'an' : 'a'} ${l}`;
}
