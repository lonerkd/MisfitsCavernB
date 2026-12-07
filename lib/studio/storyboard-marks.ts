// Marks on a storyboard frame: arrows (a camera move, a cross, an eyeline) and short tags. Pure. A frame is 1600 x 900 so an
// arrow keeps its shape at any card size; the database keeps the list small (12 arrows, 8 tags) and the app keeps it well formed.

export const FRAME_W = 1600;
export const FRAME_H = 900;
export const MAX_ARROWS = 12;
export const MAX_TAGS = 8;
export const MAX_TAG_LENGTH = 24;
/** An arrow shorter than this is a click, not a drawing. */
export const MIN_ARROW = 60;

export type FrameArrow = { x1: number; y1: number; x2: number; y2: number };

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n)));

/** The arrows a shot holds, from whatever the database returned: anything that is not a well-formed arrow is dropped. */
export function parseArrows(value: unknown): FrameArrow[] {
  if (!Array.isArray(value)) return [];
  const out: FrameArrow[] = [];
  for (const v of value) {
    if (!v || typeof v !== 'object') continue;
    const { x1, y1, x2, y2 } = v as Record<string, unknown>;
    if (![x1, y1, x2, y2].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    out.push({ x1: clamp(x1 as number, FRAME_W), y1: clamp(y1 as number, FRAME_H), x2: clamp(x2 as number, FRAME_W), y2: clamp(y2 as number, FRAME_H) });
    if (out.length === MAX_ARROWS) break;
  }
  return out;
}

/** An arrow from a drag, in frame units; null when the drag was too short to mean an arrow. `box` is the frame's size on screen. */
export function arrowFromDrag(from: { x: number; y: number }, to: { x: number; y: number }, box: { width: number; height: number }): FrameArrow | null {
  if (box.width <= 0 || box.height <= 0) return null;
  const sx = FRAME_W / box.width;
  const sy = FRAME_H / box.height;
  const a: FrameArrow = { x1: clamp(from.x * sx, FRAME_W), y1: clamp(from.y * sy, FRAME_H), x2: clamp(to.x * sx, FRAME_W), y2: clamp(to.y * sy, FRAME_H) };
  return Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < MIN_ARROW ? null : a;
}

/** The two short barbs of an arrowhead at (x2, y2), as a polyline's points. */
export function arrowHead(a: FrameArrow, size = 38): string {
  const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
  const barb = (turn: number) => `${Math.round(a.x2 - size * Math.cos(angle + turn))},${Math.round(a.y2 - size * Math.sin(angle + turn))}`;
  return `${barb(Math.PI / 6)} ${a.x2},${a.y2} ${barb(-Math.PI / 6)}`;
}

/** A tag as it is stored: trimmed, one line, no longer than a tag may be. Empty when nothing is left. */
export function cleanTag(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_LENGTH);
}

/** The tags with this one added; unchanged when it is empty, already there (any case) or the shot is full. */
export function addTag(tags: readonly string[], raw: string): string[] {
  const tag = cleanTag(raw);
  if (!tag || tags.length >= MAX_TAGS || tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return [...tags];
  return [...tags, tag];
}
