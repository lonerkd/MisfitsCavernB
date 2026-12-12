/**
 * What the Library remembers across its own remounts, per project, for this
 * tab's life: the board the References filter was showing. Each Library
 * section remounts the tab (the Studio keys its tool by section), so without
 * this, opening Find dropped the board a kept image should land on.
 */
const boards = new Map<string, string | null>();

export function rememberedBoard(projectId: string): string | null {
  return boards.get(projectId) ?? null;
}

export function rememberBoard(projectId: string, board: string | null): void {
  if (board) boards.set(projectId, board); else boards.delete(projectId);
}
