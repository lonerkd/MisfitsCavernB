// Which reference searches a project's form leads with (BACKLOG 3.80,
// workstream E): a film looks up films and stills first, a book looks up
// books, a design or art project looks up art, a music project looks up
// art and music videos (its songs are in Sound). Every search stays
// available; the form only decides the order and which few lead.

export type FindMode = 'films' | 'images' | 'videos' | 'wiki' | 'books' | 'art';

export const ALL_MODES: readonly FindMode[] = ['films', 'images', 'videos', 'wiki', 'books', 'art'];

/** The project's form, read from its format name (formats are data, so this reads words, not ids). */
export function formOf(format: string | null | undefined): 'film' | 'music' | 'book' | 'design' | 'game' | 'audio' | 'writing' | 'other' {
  const f = (format ?? '').toLowerCase();
  if (/music video/.test(f)) return 'film';
  if (/\b(music|album|single|ep|song|track)\b/.test(f)) return 'music';
  if (/\b(book|novel|comic|graphic novel|nonfiction|non-fiction|poetry|memoir)\b/.test(f)) return 'book';
  if (/\b(design|brand|illustration|visual art|art|photo|photography|painting)\b/.test(f)) return 'design';
  if (/\bgame\b/.test(f)) return 'game';
  if (/\b(podcast|radio|audio)\b/.test(f)) return 'audio';
  if (/\b(blog|newsletter|copy|advertising|article|essay)\b/.test(f)) return 'writing';
  if (/\b(film|feature|short|documentary|series|episode|pilot|youtube|video|commercial|screenplay)\b/.test(f)) return 'film';
  return 'other';
}

const LEAD: Record<ReturnType<typeof formOf>, readonly FindMode[]> = {
  film: ['films', 'images', 'videos', 'wiki'],
  music: ['art', 'images', 'videos', 'wiki'],
  book: ['books', 'wiki', 'art', 'images'],
  design: ['art', 'images', 'books', 'wiki'],
  game: ['art', 'images', 'films', 'wiki'],
  audio: ['wiki', 'books', 'videos', 'images'],
  writing: ['wiki', 'books', 'images', 'art'],
  other: ['images', 'wiki', 'books', 'art'],
};

/** Every search, the form's leading ones first. */
export function modesFor(format: string | null | undefined): FindMode[] {
  const lead = LEAD[formOf(format)];
  return [...lead, ...ALL_MODES.filter((m) => !lead.includes(m))];
}

/** The searches to offer beside the suite's own results for a typed search (the command palette): the form's first three. */
export function paletteModesFor(format: string | null | undefined): FindMode[] {
  return modesFor(format).slice(0, 3);
}

/** Where a reference search opens: Library › Find, on that search, with the words. */
export function findHref(mode: FindMode, q: string): string {
  return `/studio?${new URLSearchParams({ tab: 'library', section: 'find', find: mode, q: q.trim().slice(0, 200) })}`;
}
