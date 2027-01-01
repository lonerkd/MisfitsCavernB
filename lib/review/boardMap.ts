// Two versions of a board side by side (BACKLOG 3.80 H): each card as a box where it sat, so what moved, what came and what
// went is seen as well as read. Pure: the panel draws what this returns. A card is taken as a 4:3 box of its width, as the
// board draws an unstyled card; positions and widths are the board's own units, scaled to fit both versions on one frame.
import type { BoardData } from './compare';

export type MapStatus = 'same' | 'added' | 'removed' | 'changed';
export type MapBox = { id: string; x: number; y: number; w: number; h: number; status: MapStatus };
export type BoardSideBySide = { width: number; height: number; before: MapBox[]; after: MapBox[]; counts: Record<MapStatus, number> };

const ASPECT = 0.75;
const FRAME = 100;

export function boardSideBySide(before: BoardData, after: BoardData): BoardSideBySide {
  const was = new Map(before.items.map((c) => [c.id, c]));
  const now = new Map(after.items.map((c) => [c.id, c]));
  const all = [...before.items, ...after.items];
  const minX = Math.min(0, ...all.map((c) => c.x));
  const minY = Math.min(0, ...all.map((c) => c.y));
  const maxX = Math.max(1, ...all.map((c) => c.x + c.w));
  const maxY = Math.max(1, ...all.map((c) => c.y + c.w * ASPECT));
  const scale = FRAME / Math.max(maxX - minX, (maxY - minY) * 1.6);
  const width = FRAME;
  const height = Math.max(20, Math.ceil((maxY - minY) * scale));
  const box = (c: BoardData['items'][number], status: MapStatus): MapBox => ({
    id: c.id, status, x: (c.x - minX) * scale, y: (c.y - minY) * scale, w: c.w * scale, h: c.w * ASPECT * scale,
  });
  const changed = (a: BoardData['items'][number], b: BoardData['items'][number]) =>
    (a.note ?? '') !== (b.note ?? '') || Math.abs(a.x - b.x) > 0.5 || Math.abs(a.y - b.y) > 0.5 || Math.abs(a.w - b.w) > 0.5 || (a.group_id ?? null) !== (b.group_id ?? null);
  const counts: Record<MapStatus, number> = { same: 0, added: 0, removed: 0, changed: 0 };
  const beforeBoxes = before.items.map((c) => {
    const n = now.get(c.id);
    const status: MapStatus = !n ? 'removed' : changed(c, n) ? 'changed' : 'same';
    if (status === 'removed') counts.removed += 1;
    return box(c, status);
  });
  const afterBoxes = after.items.map((c) => {
    const o = was.get(c.id);
    const status: MapStatus = !o ? 'added' : changed(o, c) ? 'changed' : 'same';
    if (status === 'added') counts.added += 1; else if (status === 'changed') counts.changed += 1; else counts.same += 1;
    return box(c, status);
  });
  return { width, height, before: beforeBoxes, after: afterBoxes, counts };
}
