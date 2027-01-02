// The creative forms the story tools know (BACKLOG 3.80, stream G). A project's format names its form; the form picks the
// structures it is offered, the words of its story interview, and what "Stuck?" asks. Film is one form among them, the richest,
// and keeps every word it had. Pure data, no imports: safe in tests and on any screen.
//
// A format is matched by its name (and, for the new packs, by the pack id stream C gives it), so a format row named "Album",
// "EP" or "Music" all read as music. A format the suite does not know reads as `other`, which is offered every structure.

export type CreativeForm =
  | 'film' | 'series' | 'documentary' | 'music' | 'book' | 'game' | 'podcast' | 'youtube' | 'blog' | 'design' | 'advertising' | 'other';

export interface FormWords {
  /** What one part of the work is called: a scene, a section, a chapter, a level. */
  unit: string;
  units: string;
  /** What the whole is called, for a sentence ("the song", "the book"). */
  whole: string;
  /** The first-run banner's opening words ("New film?"). */
  newOne: string;
}

export const FORM_WORDS: Readonly<Record<CreativeForm, FormWords>> = {
  film: { unit: 'scene', units: 'scenes', whole: 'the film', newOne: 'New film?' },
  series: { unit: 'scene', units: 'scenes', whole: 'the episode', newOne: 'New series?' },
  documentary: { unit: 'sequence', units: 'sequences', whole: 'the film', newOne: 'New documentary?' },
  music: { unit: 'section', units: 'sections', whole: 'the song', newOne: 'New song?' },
  book: { unit: 'chapter', units: 'chapters', whole: 'the book', newOne: 'New book?' },
  game: { unit: 'level', units: 'levels', whole: 'the game', newOne: 'New game?' },
  podcast: { unit: 'segment', units: 'segments', whole: 'the episode', newOne: 'New podcast?' },
  youtube: { unit: 'section', units: 'sections', whole: 'the video', newOne: 'New video?' },
  blog: { unit: 'section', units: 'sections', whole: 'the piece', newOne: 'New piece?' },
  design: { unit: 'stage', units: 'stages', whole: 'the piece', newOne: 'New design?' },
  advertising: { unit: 'beat', units: 'beats', whole: 'the spot', newOne: 'New campaign?' },
  // A format the suite does not know is read as a screenplay, so its parts are scenes.
  other: { unit: 'scene', units: 'scenes', whole: 'the work', newOne: 'New project?' },
};

// By lower-cased format name or pack id. Today's formats first, then the new packs' names and the kinds of project inside them.
const BY_NAME: Readonly<Record<string, CreativeForm>> = {
  feature: 'film', 'short film': 'film', 'music video': 'film', commercial: 'film', film: 'film', animation: 'film',
  series: 'series', 'limited series': 'series', 'web series': 'series', anime: 'series',
  documentary: 'documentary',
  podcast: 'podcast',
  'video game': 'game', game: 'game',
  youtube: 'youtube', video: 'youtube',
  'blog / newsletter': 'blog', blog: 'blog', newsletter: 'blog', article: 'blog',
  advertising: 'advertising', copywriting: 'advertising',
  music: 'music', song: 'music', single: 'music', ep: 'music', album: 'music',
  book: 'book', novel: 'book', nonfiction: 'book', 'non-fiction': 'book', comic: 'book', 'graphic novel': 'book', 'short story': 'book', poetry: 'book',
  design: 'design', 'visual art': 'design', art: 'design', brand: 'design', branding: 'design', illustration: 'design',
};

/** The form a project's format is (its main format; companions do not change the form). */
export function formOf(format: string | null | undefined): CreativeForm {
  const f = (format ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return BY_NAME[f] ?? 'other';
}

/** The forms (besides a feature or short film) whose story interview is offered as the first step of an empty script. */
export const FIRST_RUN_FORMS: ReadonlySet<CreativeForm> = new Set(['music', 'book', 'game']);

/** The palette's words under "Open ScriptOS": the screenplay editor for film, else what a project of this format writes ("Write the song"). */
export function writeHint(format: string | null | undefined): string {
  const form = formOf(format);
  return form === 'film' || form === 'other' || form === 'series' || form === 'documentary' ? 'Screenplay editor' : `Write ${FORM_WORDS[form].whole}`;
}
