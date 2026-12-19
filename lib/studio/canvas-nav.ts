// Opening one board from anywhere in the Studio (a card's "Branch from here", a branch's way back): the address says
// Library › Mood boards and which board (?board=), so back and forward walk it, and the boards panel opens that board.

export const OPEN_BOARD_EVENT = 'mc:open-board';

/** The Studio address of one board, from the current one (other parameters, such as the project, are kept). */
export function boardAddress(href: string, boardId: string): string {
  const url = new URL(href);
  url.searchParams.set('tab', 'library');
  url.searchParams.set('section', 'boards');
  url.searchParams.delete('view');
  url.searchParams.set('board', boardId);
  return url.toString();
}

/** The board an address asks for, if any. */
export const boardOfAddress = (search: string): string | null => new URLSearchParams(search).get('board');

/** Go to a board: a history entry, then the Studio re-reads the address and the panel hears which board. */
export function openBoard(boardId: string): void {
  const next = boardAddress(window.location.href, boardId);
  if (next !== window.location.href) window.history.pushState(null, '', next);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.dispatchEvent(new CustomEvent(OPEN_BOARD_EVENT, { detail: boardId }));
}
