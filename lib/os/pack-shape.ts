// The shape a pack gives the Studio (creative core, workstream B; owner, 2026-12-19: the Cavern is the creative space for any
// kind of project, film the richest pack). A format (public.project_formats) says which layers it takes, which tools it shows
// and what it calls its sections and tools. Ids never change: the shape only filters and renames, so every link, split layout
// and milestone keeps working, and a format with the defaults (every film format) renders exactly as before.
//
// - core: every project (Home, the Library, Release, the money and paperwork, the cut review and finishing path, revisions)
// - story: characters, scenes, the world and the story itself (film, books, games, fiction podcasts)
// - production: anything shot on a set (the breakdown, the schedule, call sheets, the departments, the day, the cut's review)
//
// Stage words are not here: they stay in `phase_labels`, their home since the formats table began.
// This file is the light half every page that lists formats loads; the Studio's own half (which tools exist, which layer each
// is in, how packs compose) is in studio-sections.ts.

export type StudioSectionId = 'home' | 'write' | 'library' | 'prep' | 'shoot' | 'post' | 'release' | 'office';

export const STUDIO_SECTION_IDS: readonly StudioSectionId[] = ['home', 'write', 'library', 'prep', 'shoot', 'post', 'release', 'office'];

export type PackLayer = 'core' | 'story' | 'production';
export const PACK_LAYERS: readonly PackLayer[] = ['core', 'story', 'production'];

export interface PackWords {
  /** What the pack calls a section (Post is "Edit" for a podcast). */
  sections: Partial<Record<StudioSectionId, string>>;
  /** What the pack calls a tool, by its key (`production:schedule` is "Recording sessions"). */
  tools: Record<string, string>;
}

export interface PackShape {
  layers: PackLayer[];
  /** Empty: every tool of its layers. Otherwise exactly these tool keys, which may borrow a tool from another layer. */
  tools: string[];
  words: PackWords;
}

/** Today's Studio: every layer, every tool, the standard words. A project whose format is unknown or not loaded yet gets it. */
export const FULL_SHAPE: PackShape = { layers: [...PACK_LAYERS], tools: [], words: { sections: {}, tools: {} } };

const WORD_MAX = 30;
const KEY = /^[a-z]+(:[a-z]+)?$/;
const cleanWord = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, WORD_MAX) : '');

/**
 * A row's `layers`, `tools` and `words`, read tolerantly: anything malformed is dropped, a row without the columns is today's
 * Studio. Tool keys are only checked for their form here; `toPackShape` (studio-sections.ts) checks them against the tools.
 */
export function readPackShape(row: { layers?: unknown; tools?: unknown; words?: unknown } | null | undefined): PackShape {
  if (!row || !('layers' in row || 'tools' in row || 'words' in row)) return FULL_SHAPE;
  const layers = Array.isArray(row.layers)
    ? PACK_LAYERS.filter((l) => l === 'core' || (row.layers as unknown[]).includes(l))
    : [...PACK_LAYERS];
  const tools = Array.isArray(row.tools) ? [...new Set((row.tools as unknown[]).filter((k): k is string => typeof k === 'string' && KEY.test(k)))].slice(0, 80) : [];
  const raw = row.words && typeof row.words === 'object' ? (row.words as { sections?: unknown; tools?: unknown }) : {};
  const sections: PackWords['sections'] = {};
  if (raw.sections && typeof raw.sections === 'object') {
    for (const id of STUDIO_SECTION_IDS) {
      const w = cleanWord((raw.sections as Record<string, unknown>)[id]);
      if (w) sections[id] = w;
    }
  }
  const toolWords: PackWords['tools'] = {};
  if (raw.tools && typeof raw.tools === 'object') {
    for (const [k, v] of Object.entries(raw.tools as Record<string, unknown>)) {
      const w = cleanWord(v);
      if (w && KEY.test(k)) toolWords[k] = w;
    }
  }
  return { layers, tools, words: { sections, tools: toolWords } };
}
