// The Cavern in a line, said one way everywhere it introduces itself: the page
// title's description, the landing, the share card and the "made in" line on a
// shared project. Owner, 2026-12-19: the Cavern is the creative space for any
// creative, on any part of any kind of project; film is its deepest example,
// not its frame (plan 2026-12-19-creative-core, decision 7). Kept free of any
// import so the share card's image route can read it.

/** The line under the name. */
export const TAGLINE = 'The creative space for every part of any project, the hardest parts included.';

/** The name and the line together, for headings that a screen reader hears first. */
export const NAME_AND_TAGLINE = `The Cavern: ${TAGLINE.charAt(0).toLowerCase()}${TAGLINE.slice(1)}`;

/** A sentence for search results and link previews: the line, then what it holds. */
export const DESCRIPTION = `${TAGLINE} Write, plan, make, finish and share a film, an album, a book, a game, a brand or a show, with the people you make it with, in one connected place.`;
