/**
 * A three-way merge of two versions of a script that share an ancestor: a branch and the script it was branched from.
 *
 * `base` is the text both started from (the branch's `branch_base`), `ours` is the script open in the editor (the one the
 * merge lands in) and `theirs` is the other side. The texts are cut into lines (a screenplay line is a paragraph: a heading,
 * a cue, a speech, an action block) and aligned through the base, the way diff3 does: wherever a base line survives on both
 * sides the three agree, and each stretch between two such lines is one chunk.
 *
 * A chunk only one side changed merges by itself (ours stands; theirs is offered and taken unless the writer rejects it);
 * a chunk both sides changed the same way is taken once; a chunk both sides changed differently is a clash, and the writer
 * picks: keep mine, take theirs, or both (mine first). Nothing is decided silently: `mergeScripts` reports every chunk, and
 * `resolveMerge` writes the text from the writer's choices.
 */
import * as Diff from 'diff';
import { headingKey, typeLines } from './compare';

export type MergeChunk =
  /** Lines all three agree on. */
  | { kind: 'same'; lines: string[] }
  /** Only the open script changed this stretch: its version stands. */
  | { kind: 'ours'; base: string[]; lines: string[]; scene: string }
  /** Only the other side changed it: offered, taken unless rejected. */
  | { kind: 'theirs'; base: string[]; lines: string[]; scene: string }
  /** Both made the very same change. */
  | { kind: 'both'; base: string[]; lines: string[]; scene: string }
  /** Both changed it, differently: the writer picks. */
  | { kind: 'clash'; base: string[]; ours: string[]; theirs: string[]; scene: string; combined?: string[] };

/** What the writer decided for a chunk: for `theirs`, take or leave; for a clash, mine, theirs or both (mine first). */
export type MergeChoice = 'ours' | 'theirs' | 'both' | 'words';

export interface MergeResult {
  chunks: MergeChunk[];
  /** The line break the open script uses ("\r\n" or "\n"): the merged text keeps it, so only merged lines change. */
  eol: string;
  /** Chunks only the other side changed (offered). */
  incoming: number;
  /** Chunks both sides changed differently (the writer must pick). */
  clashes: number;
  /** Chunks only the open script changed (kept). */
  kept: number;
  /** True when the other side holds nothing the open script lacks. */
  upToDate: boolean;
}

/** Words and the spaces between them, each its own token, so joining the tokens gives the text back. */
const wordTokens = (text: string) => text.split(/(\s+)/).filter((t) => t !== '');

/**
 * A word-level three-way merge of one clashing stretch: the same alignment as the line merge, over words. When the two sides
 * changed different words (or the same words the same way) the result holds both edits; when they changed the very same
 * words differently there is no honest combination and it returns null, so the writer picks a side.
 */
export function mergeWords(base: string, ours: string, theirs: string): string | null {
  const B = wordTokens(base);
  const A = wordTokens(ours);
  const T = wordTokens(theirs);
  const inA = survivors(B, A);
  const inT = survivors(B, T);
  const out: string[] = [];
  let i = 0;
  let a = 0;
  let t = 0;
  while (i < B.length || a < A.length || t < T.length) {
    if (i < B.length && inA[i] === a && inT[i] === t) { out.push(B[i]); i++; a++; t++; continue; }
    let k = i;
    while (k < B.length && (inA[k] === -1 || inT[k] === -1)) k++;
    const aEnd = k < B.length ? inA[k] : A.length;
    const tEnd = k < B.length ? inT[k] : T.length;
    const b = B.slice(i, k);
    const o = A.slice(a, aEnd);
    const th = T.slice(t, tEnd);
    if (same(o, b)) out.push(...th);
    else if (same(th, b) || same(o, th)) out.push(...o);
    else return null;
    i = k; a = aEnd; t = tEnd;
  }
  return out.join('');
}

/** The text cut into runs, each marked when it is not in `base` (a word the side added or rewrote), for showing what changed. */
export function changedWords(base: string, side: string): { text: string; changed: boolean }[] {
  const runs: { text: string; changed: boolean }[] = [];
  for (const part of Diff.diffArrays(wordTokens(base), wordTokens(side))) {
    if (part.removed) continue;
    const text = part.value.join('');
    const changed = !!part.added;
    const last = runs[runs.length - 1];
    if (last && last.changed === changed) last.text += text;
    else runs.push({ text, changed });
  }
  return runs;
}

/** For each line of `base`, the line of `other` it survives as, or -1 when it was cut or rewritten. Monotonic. */
function survivors(base: string[], other: string[]): Int32Array {
  const at = new Int32Array(base.length).fill(-1);
  let b = 0;
  let o = 0;
  for (const part of Diff.diffArrays(base, other)) {
    const n = part.count ?? part.value.length;
    if (part.added) o += n;
    else if (part.removed) b += n;
    else for (let k = 0; k < n; k++) at[b++] = o++;
  }
  return at;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((line, i) => line === b[i]);

/** The scene heading each base line sits under ('' before the first). */
function scenesOf(lines: string[]): string[] {
  const types = typeLines(lines);
  const out: string[] = [];
  let current = '';
  for (let i = 0; i < lines.length; i++) {
    if (types[i] === 'slug') current = headingKey(lines[i]);
    out.push(current);
  }
  return out;
}

/** Split a script into lines the way the editor keeps it (a bare "\n" between lines; "\r\n" read as one break). */
function linesOf(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').split('\n');
}

export function mergeScripts(base: string, ours: string, theirs: string): MergeResult {
  const B = linesOf(base);
  const A = linesOf(ours);
  const T = linesOf(theirs);
  const inA = survivors(B, A);
  const inT = survivors(B, T);
  const sceneAt = scenesOf(B);
  // A chunk that adds lines after the last base line, or before the first, still belongs to a scene: the one it follows.
  const sceneFor = (i: number) => sceneAt[Math.min(i, B.length - 1)] ?? '';

  const chunks: MergeChunk[] = [];
  let i = 0;
  let a = 0;
  let t = 0;
  while (i < B.length || a < A.length || t < T.length) {
    if (i < B.length && inA[i] === a && inT[i] === t) {
      const run: string[] = [];
      while (i < B.length && inA[i] === a && inT[i] === t) { run.push(B[i]); i++; a++; t++; }
      const last = chunks[chunks.length - 1];
      if (last?.kind === 'same') last.lines.push(...run);
      else chunks.push({ kind: 'same', lines: run });
      continue;
    }
    // The next base line both sides kept is where the three agree again.
    let k = i;
    while (k < B.length && (inA[k] === -1 || inT[k] === -1)) k++;
    const aEnd = k < B.length ? inA[k] : A.length;
    const tEnd = k < B.length ? inT[k] : T.length;
    const b = B.slice(i, k);
    const o = A.slice(a, aEnd);
    const th = T.slice(t, tEnd);
    const scene = sceneFor(i);
    if (same(o, b)) chunks.push({ kind: 'theirs', base: b, lines: th, scene });
    else if (same(th, b)) chunks.push({ kind: 'ours', base: b, lines: o, scene });
    else if (same(o, th)) chunks.push({ kind: 'both', base: b, lines: o, scene });
    else {
      const combined = mergeWords(b.join('\n'), o.join('\n'), th.join('\n'));
      chunks.push({ kind: 'clash', base: b, ours: o, theirs: th, scene, ...(combined !== null ? { combined: combined.split('\n') } : {}) });
    }
    i = k;
    a = aEnd;
    t = tEnd;
  }

  const incoming = chunks.filter((c) => c.kind === 'theirs').length;
  const clashes = chunks.filter((c) => c.kind === 'clash').length;
  const kept = chunks.filter((c) => c.kind === 'ours').length;
  return { chunks, eol: /\r\n/.test(ours) ? '\r\n' : '\n', incoming, clashes, kept, upToDate: incoming === 0 && clashes === 0 };
}

/**
 * The merged text. `choices` is indexed by chunk: an incoming chunk is taken unless its choice is 'ours' (rejected);
 * a clash needs a choice, and one without throws (the view does not offer Apply until every clash is picked).
 */
export function resolveMerge(chunks: MergeChunk[], choices: ReadonlyMap<number, MergeChoice>, eol = '\n'): string {
  const out: string[] = [];
  chunks.forEach((c, idx) => {
    const pick = choices.get(idx);
    switch (c.kind) {
      case 'same': out.push(...c.lines); break;
      case 'ours': case 'both': out.push(...c.lines); break;
      case 'theirs': out.push(...(pick === 'ours' ? c.base : c.lines)); break;
      case 'clash':
        if (!pick) throw new Error('A clash has no choice yet');
        if (pick === 'ours') out.push(...c.ours);
        else if (pick === 'theirs') out.push(...c.theirs);
        else if (pick === 'words') out.push(...(c.combined ?? c.ours));
        else out.push(...c.ours, ...c.theirs);
        break;
    }
  });
  return out.join(eol);
}

/** How many chunks put the other side's words in: incoming ones taken, and clashes resolved to theirs or both. */
export function takenFromTheirs(chunks: MergeChunk[], choices: ReadonlyMap<number, MergeChoice>): number {
  return chunks.reduce((n, c, idx) => {
    const pick = choices.get(idx);
    if (c.kind === 'theirs') return n + (pick === 'ours' ? 0 : 1);
    if (c.kind === 'clash') return n + (pick === 'theirs' || pick === 'both' || pick === 'words' ? 1 : 0);
    return n;
  }, 0);
}

/**
 * Changes that are one move: the other side cut a block of lines in one place (a chunk whose lines are gone) and put the very
 * same lines somewhere else (a chunk that adds them). Maps the cut chunk's index to the added chunk's index. A block counts
 * only when it holds at least two lines of text, so a single repeated line is never read as a move.
 */
export function movedBlocks(chunks: MergeChunk[]): Map<number, number> {
  const key = (lines: string[]) => lines.map((l) => l.trim()).filter(Boolean).join('\n');
  const adds = new Map<string, number>();
  chunks.forEach((c, i) => { if (c.kind === 'theirs' && !key(c.base) && key(c.lines).split('\n').length >= 2) adds.set(key(c.lines), i); });
  const out = new Map<number, number>();
  chunks.forEach((c, i) => {
    if (c.kind !== 'theirs' || key(c.lines)) return;
    const k = key(c.base);
    const to = adds.get(k);
    if (to !== undefined && k.split('\n').length >= 2) { out.set(i, to); adds.delete(k); }
  });
  return out;
}

/** Clashes not yet picked. */
export function unresolvedClashes(chunks: MergeChunk[], choices: ReadonlyMap<number, MergeChoice>): number {
  return chunks.reduce((n, c, idx) => n + (c.kind === 'clash' && !choices.has(idx) ? 1 : 0), 0);
}
