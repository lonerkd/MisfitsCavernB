// Plan the shoot from an ad, an article or a video script (BACKLOG 3.51, slice 21, P21b). When the reader finds no sections in a
// `copy`, `prose` or `video-script` script (no heading the format's own rule knows, so the script has no scenes), its blank-line
// blocks become scenes in order, so the breakdown and the schedule work as they do for a screenplay. A script whose reader already
// yields scenes is left alone: there is never a second index. The result has the shape `studio.syncScriptScenes` takes. Pure.

import type { ParsedSceneInput } from '@/lib/studio/scene-sync';

export const PLAN_FORMATS = ['copy', 'prose', 'video-script'] as const;
export const MAX_PLANNED = 50;
/** About seven lines of a page make an eighth. */
const LINES_PER_EIGHTH = 7;

const firstSentence = (text: string): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  const m = /^(.+?[.!?])(\s|$)/.exec(flat);
  const s = (m ? m[1] : flat).trim();
  return s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s;
};

/** Whether the Scenes tab offers Plan the shoot: an eligible format, and the reader found no section in it. */
export function canPlanSections(format: string | null | undefined, lines: ReadonlyArray<{ type: string; text: string }>): boolean {
  return (PLAN_FORMATS as readonly string[]).includes(format ?? '') && !lines.some((l) => l.type === 'slug') && lines.some((l) => l.type !== 'empty' && l.text.trim());
}

/** The scenes Plan the shoot makes: one per blank-line block, at most 50 (`overflow` counts the rest, joined into the last). */
export function planSections(format: string | null | undefined, lines: ReadonlyArray<{ type: string; text: string }>): { scenes: ParsedSceneInput[]; overflow: number } {
  if (!canPlanSections(format, lines)) return { scenes: [], overflow: 0 };
  const blocks: string[][] = [];
  let open: string[] | null = null;
  for (const l of lines) {
    const t = l.text.trim();
    if (l.type === 'empty' || !t) { open = null; continue; }
    if (l.type === 'synopsis' || l.type === 'note') continue;
    if (!open) { open = []; blocks.push(open); }
    open.push(t);
  }
  const kept = blocks.slice(0, MAX_PLANNED);
  const overflow = Math.max(0, blocks.length - MAX_PLANNED);
  // Nothing is dropped: the blocks past the fiftieth are counted in the last scene's length.
  if (overflow) kept[kept.length - 1] = [...kept[kept.length - 1], ...blocks.slice(MAX_PLANNED).flat()];
  return {
    scenes: kept.map((b, i) => ({ heading: `${i + 1}. ${firstSentence(b.join(' '))}`, eighths: Math.max(1, Math.round(b.length / LINES_PER_EIGHTH)) })),
    overflow,
  };
}
