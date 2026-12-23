import { FIRST_RUN_FORMS, formOf } from './forms';

/**
 * Whether to offer the story interview as the first step of a new project (BACKLOG 3.25): a feature or short film, as before,
 * and now a song, a book or a game (3.80), each with its own questions. A music video or a commercial is not offered it.
 */
const FILM_TYPES = new Set(['Feature', 'Short Film']);
const offered = (type: string | null | undefined) => FILM_TYPES.has(type ?? '') || FIRST_RUN_FORMS.has(formOf(type));

export const firstRunKey = (projectId: string) => `story-first-run:${projectId}`;

export function offerStoryFirstRun(o: {
  projectId: string | null | undefined;
  projectType: string | null | undefined;
  isOwner: boolean;
  scriptText: string;
  /** The interview has been read (an unread one is never offered over). */
  interviewLoaded: boolean;
  answered: boolean;
  prefsLoaded: boolean;
  dismissed: string[];
}): boolean {
  return Boolean(
    o.projectId && o.isOwner && offered(o.projectType) && !o.scriptText.trim()
    && o.interviewLoaded && !o.answered && o.prefsLoaded && !o.dismissed.includes(firstRunKey(o.projectId)),
  );
}
