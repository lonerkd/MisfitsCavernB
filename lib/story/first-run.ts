/** Whether to offer the story interview as the first step of a new film project (BACKLOG 3.25). */
const FILM_TYPES = new Set(['Feature', 'Short Film']);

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
    o.projectId && o.isOwner && FILM_TYPES.has(o.projectType ?? '') && !o.scriptText.trim()
    && o.interviewLoaded && !o.answered && o.prefsLoaded && !o.dismissed.includes(firstRunKey(o.projectId)),
  );
}
