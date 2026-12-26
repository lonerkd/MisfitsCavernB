// Suggested edits to a script (BACKLOG 3.88, slice 15, branch 15-A): a suggestion is new words for one or more scenes. The script
// never changes until a writer takes or leaves each scene in the editor; the taken text then lands as that writer's own edit. Pure:
// `planSuggestion` says, scene by scene, whether the suggestion still applies cleanly, needs the merge view, or can no longer be taken,
// and `applyTaken` writes the text from the writer's choices.

import { mergeScripts, resolveMerge, type MergeChoice, type MergeResult } from './merge';

/** A scene's lines in the current text, 0-based and inclusive. */
export interface SceneRange { from: number; to: number }
/** One scene of a suggestion: the scene's text as the suggester read it, and their text. */
export interface SuggestionChunk { scene_id: string; base_text: string; text: string }

export type PlannedScene =
  | { sceneId: string; state: 'clean'; current: string; suggested: string; merge: null }
  | { sceneId: string; state: 'changed'; current: string; suggested: string; merge: MergeResult }
  | { sceneId: string; state: 'gone'; current: null; suggested: string; merge: null };

/** What the writer chose for a scene: leave it, or take it (with the merge view's choices for a changed scene). */
export interface SceneChoice { take: boolean; merge?: ReadonlyMap<number, MergeChoice> }

const LINES = /\r?\n/;
const norm = (s: string) => s.replace(/\r\n/g, '\n');

/** Each chunk against the text as it is now: unchanged since it was read (clean), changed since (changed), or no longer there (gone). */
export function planSuggestion(content: string, ranges: Readonly<Record<string, SceneRange>>, chunks: readonly SuggestionChunk[]): PlannedScene[] {
  const lines = content.split(LINES);
  return chunks.map((c): PlannedScene => {
    const r = ranges[c.scene_id];
    if (!r || r.from < 0 || r.to < r.from || r.to >= lines.length) return { sceneId: c.scene_id, state: 'gone', current: null, suggested: c.text, merge: null };
    const current = lines.slice(r.from, r.to + 1).join('\n');
    if (norm(current) === norm(c.base_text)) return { sceneId: c.scene_id, state: 'clean', current, suggested: c.text, merge: null };
    return { sceneId: c.scene_id, state: 'changed', current, suggested: c.text, merge: mergeScripts(norm(c.base_text), current, norm(c.text)) };
  });
}

/**
 * The new full text: each taken scene's range replaced, from the last range up so earlier line numbers hold, in the text's own line
 * breaks. A gone scene is never taken; a changed one is resolved with its merge choices (an unpicked clash throws, as the merge view
 * does not offer Take until every clash is picked). With nothing taken it returns the same text.
 */
export function applyTaken(content: string, ranges: Readonly<Record<string, SceneRange>>, plan: readonly PlannedScene[], choices: ReadonlyMap<string, SceneChoice>): string {
  const eol = /\r\n/.test(content) ? '\r\n' : '\n';
  const lines = content.split(LINES);
  const taken = plan
    .filter((p) => p.state !== 'gone' && choices.get(p.sceneId)?.take)
    .map((p) => ({ p, r: ranges[p.sceneId] }))
    .filter((x) => !!x.r)
    .sort((a, b) => b.r.from - a.r.from);
  if (!taken.length) return content;
  for (const { p, r } of taken) {
    const text = p.state === 'clean' ? norm(p.suggested) : resolveMerge(p.merge!.chunks, choices.get(p.sceneId)?.merge ?? new Map(), '\n');
    lines.splice(r.from, r.to - r.from + 1, ...text.split('\n'));
  }
  return lines.join(eol);
}
