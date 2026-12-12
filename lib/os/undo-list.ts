// Undo for an entry taken out of a list that is kept whole (a jsonb column such as a project's festivals or deals). The inverse
// reads the list as it is now, so an edit someone made while Undo waited is kept, and puts the entry back where it was.
import { UndoRefused } from '@/lib/os/undo';

/** The list with `item` back at `at` (or at the end, when the list has since grown shorter). Refuses when it is already back. */
export function putBackAt<T extends { id: string }>(list: readonly T[], item: T, at: number): T[] {
  if (list.some((x) => x.id === item.id)) throw new UndoRefused('That is already back.');
  const next = [...list];
  next.splice(Math.max(0, Math.min(at, next.length)), 0, item);
  return next;
}
