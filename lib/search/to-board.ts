// Drop on canvas: a search result that is one of the open project's things, or one of its Library items, can go straight
// onto one of the project's boards (the canvas, migration 20261219081500). Pure; the write is placeOnBoard in
// lib/studio/canvas-api.ts, and row security decides who may add to which board.

import type { SearchHit } from './search';

/** What a card holds for a found result: a thing (its entities row shares the row's id) or a Library item. */
export type BoardCardRef = { entity_id: string } | { media_id: string };

// The kinds whose search result is a row with an entities row under its own id (internal.entity_sync): scenes, places,
// tasks, paperwork and the project's own things. A character result is a script's character bible entry
// (script_characters), not the project's character, so it has no entity to put on a board; the board's own Add from
// project places characters. Cut notes, scripts, projects, jobs and people do not go on a board from search either
// (people are placed from the board's own team list, so a stranger never lands on one).
const THING_KINDS: ReadonlySet<SearchHit['kind']> = new Set(['scene', 'location', 'task', 'document', 'item']);

/** The card a result would make on one of the open project's boards, or null when it cannot go on one from here. */
export function boardCardFor(hit: Pick<SearchHit, 'kind' | 'id' | 'project_id'>, activeProjectId: string | null): BoardCardRef | null {
  if (!activeProjectId || hit.project_id !== activeProjectId) return null;
  if (hit.kind === 'media') return { media_id: hit.id };
  if (THING_KINDS.has(hit.kind)) return { entity_id: hit.id };
  return null;
}

export interface BoardChoice { id: string; name: string; folded_at: string | null; updated_at: string }

/** The boards a result can go on: folded branches left out, the board last dropped on first, then the newest edited. */
export function boardChoices<B extends BoardChoice>(boards: readonly B[], lastId: string | null): B[] {
  return boards
    .filter((b) => !b.folded_at)
    .sort((a, b) => (a.id === lastId ? -1 : b.id === lastId ? 1 : b.updated_at.localeCompare(a.updated_at)));
}

// The board last dropped on, per project, for this tab's life: the next drop offers it first.
const lastBoard = new Map<string, string>();
export const lastDropBoard = (projectId: string): string | null => lastBoard.get(projectId) ?? null;
export const rememberDropBoard = (projectId: string, boardId: string): void => { lastBoard.set(projectId, boardId); };
