// What the welcome's first project asks first: what you are making, in a
// maker's own words, before any format name. Each kind of work picks the
// format that fits it from the suite's list (public.project_formats), and the
// "where is it now?" choices follow the work: a film keeps its shoot words,
// everything else reads Just an idea · Making it · Finishing it · Sharing it.
// Pure, so it is tested without a database.

import { findFormat, type ProjectFormat } from '@/lib/formats/core';
import { phaseIndexIn, phasesFor, type FormatRules, type Phase } from '@/lib/os/phases';

export interface MakingKind {
  id: string;
  label: string;
  /** One line under the label: what counts as this kind of work. */
  hint: string;
  /** Format names to start in, best first (a format the suite does not have yet is skipped). */
  formats: readonly string[];
  /** A word in a format's name that also fits, once the names above are not there. */
  keywords: readonly string[];
  /** What the one-sentence pitch asks for. */
  pitch: string;
}

export const MAKING: readonly MakingKind[] = [
  { id: 'film', label: 'A film or series', hint: 'A feature, a short, episodes, a documentary', formats: ['Feature'], keywords: ['film'], pitch: 'One sentence that sells the story.' },
  { id: 'music', label: 'Music', hint: 'A single, an EP, an album', formats: ['Music', 'Album', 'Single', 'EP'], keywords: ['music', 'album'], pitch: 'One sentence on the sound and what it is about.' },
  { id: 'book', label: 'A book', hint: 'A novel, nonfiction, a comic', formats: ['Book', 'Novel'], keywords: ['book', 'novel', 'comic'], pitch: 'One sentence on what the book is about.' },
  { id: 'design', label: 'Design or art', hint: 'A brand, illustration, visual art', formats: ['Design', 'Visual Art', 'Illustration'], keywords: ['design', 'art'], pitch: 'One sentence on what it is for and how it should feel.' },
  { id: 'podcast', label: 'A podcast', hint: 'Episodes, guests, recording', formats: ['Podcast'], keywords: ['podcast'], pitch: 'One sentence on the show.' },
  { id: 'video', label: 'Videos for online', hint: 'A channel, a series of uploads', formats: ['YouTube'], keywords: ['youtube', 'video'], pitch: 'One sentence on the video and who it is for.' },
  { id: 'game', label: 'A game', hint: 'Story, levels, dialogue', formats: ['Video Game'], keywords: ['game'], pitch: 'One sentence on the game and what the player does.' },
  { id: 'writing', label: 'Writing for online', hint: 'Essays, a blog, a newsletter', formats: ['Blog / Newsletter'], keywords: ['blog', 'newsletter'], pitch: 'One sentence on what you are writing about.' },
  { id: 'ads', label: 'Ads and copy', hint: 'A campaign, spots, a brief for a client', formats: ['Advertising', 'Copywriting'], keywords: ['advert', 'copy'], pitch: 'One sentence on the product and the idea.' },
  { id: 'notes', label: 'A space for ideas', hint: 'Notes, files and boards, no stages', formats: ['Notes'], keywords: ['notes'], pitch: 'One sentence on what this space is for.' },
] as const;

/**
 * The format a kind of work starts in: its own names first, then a name with its keyword, then Other, then the first
 * format. With no list at all (it failed to load), a film starts as a Feature and anything else as Other, never as a film.
 */
export function formatForMaking(kind: MakingKind, formats: ReadonlyArray<ProjectFormat>): string | null {
  const list = formats as ProjectFormat[];
  if (!list.length) return kind.id === 'film' ? 'Feature' : 'Other';
  for (const name of kind.formats) { const f = findFormat(list, name); if (f) return f.name; }
  const byWord = list.find((f) => kind.keywords.some((k) => f.name.toLowerCase().includes(k)));
  if (byWord) return byWord.name;
  return findFormat(list, 'Other')?.name ?? list[0]?.name ?? null;
}

/** The kind of work a format belongs to, so a format picked by hand moves the "what are you making" choice with it. */
export function makingForFormat(name: string | null | undefined): MakingKind | null {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return null;
  const own = MAKING.find((k) => k.formats.some((f) => f.toLowerCase() === n));
  if (own) return own;
  return FILM_FORMATS.has(n) ? MAKING[0] : null;
}

/** The formats shot on a set, which keep the film words for where a project is now. */
const FILM_FORMATS = new Set(['feature', 'short film', 'series', 'limited series', 'web series', 'music video', 'documentary', 'commercial']);

export function isFilmFormat(name: string | null | undefined): boolean {
  return FILM_FORMATS.has((name ?? '').trim().toLowerCase());
}

export interface StageChoice { id: string; label: string; phase: Phase }

/** Where a film is now, in a filmmaker's words. */
export const FILM_STAGES: readonly StageChoice[] = [
  { id: 'idea', label: 'Just an idea', phase: 'development' },
  { id: 'writing', label: 'Writing it', phase: 'development' },
  { id: 'planning', label: 'Planning the shoot', phase: 'pre-production' },
  { id: 'shooting', label: 'Shooting', phase: 'production' },
  { id: 'editing', label: 'In the edit', phase: 'post-production' },
  { id: 'releasing', label: 'Getting it out there', phase: 'delivery' },
];

/** Where any other work is now. */
export const MAKER_STAGES: readonly StageChoice[] = [
  { id: 'idea', label: 'Just an idea', phase: 'development' },
  { id: 'making', label: 'Making it', phase: 'production' },
  { id: 'finishing', label: 'Finishing it', phase: 'post-production' },
  { id: 'sharing', label: 'Sharing it', phase: 'delivery' },
];

/** The choices for a format: none for a project with no stages, the film words for a film, the maker words for the rest. */
export function stagesFor(format: string | null | undefined, rules: FormatRules | null | undefined): readonly StageChoice[] {
  if (rules?.phased === false) return [];
  return isFilmFormat(format) ? FILM_STAGES : MAKER_STAGES;
}

/** The phase a choice starts in, folded into the phase before it when the format skips it. */
export function phaseForStage(choices: readonly StageChoice[], id: string, rules: FormatRules | null | undefined): Phase {
  const phase = choices.find((c) => c.id === id)?.phase ?? 'development';
  return phasesFor(rules)[phaseIndexIn(rules, phase)]?.id ?? 'development';
}
