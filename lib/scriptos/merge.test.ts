import { describe, expect, it } from 'vitest';
import { changedWords, mergeScripts, mergeWords, movedBlocks, resolveMerge, takenFromTheirs, unresolvedClashes, type MergeChoice } from './merge';

const BASE = [
  'INT. KITCHEN - DAY',
  '',
  'Mara pours coffee.',
  '',
  'MARA',
  'Morning.',
  '',
  'EXT. ROOF - NIGHT',
  '',
  'Wind. Leo waits.',
  '',
  'LEO',
  'You came.',
].join('\n');

const edit = (text: string, from: string, to: string) => {
  if (!text.includes(from)) throw new Error(`missing ${from}`);
  return text.replace(from, to);
};

const none = new Map<number, MergeChoice>();

describe('mergeScripts', () => {
  it('is up to date when the other side changed nothing', () => {
    const ours = edit(BASE, 'Morning.', 'Morning, Leo.');
    const r = mergeScripts(BASE, ours, BASE);
    expect(r.upToDate).toBe(true);
    expect(r.kept).toBe(1);
    expect(resolveMerge(r.chunks, none)).toBe(ours);
  });

  it('takes the other side’s change in a scene this side left alone, and keeps this side’s own', () => {
    const ours = edit(BASE, 'Morning.', 'Morning, Leo.');
    const theirs = edit(BASE, 'Wind. Leo waits.', 'Wind howls. Leo waits by the ledge.');
    const r = mergeScripts(BASE, ours, theirs);
    expect(r.incoming).toBe(1);
    expect(r.clashes).toBe(0);
    const incoming = r.chunks.find((c) => c.kind === 'theirs');
    expect(incoming && 'scene' in incoming ? incoming.scene : '').toBe('EXT. ROOF - NIGHT');
    const merged = resolveMerge(r.chunks, none);
    expect(merged).toContain('Morning, Leo.');
    expect(merged).toContain('Wind howls. Leo waits by the ledge.');
  });

  it('leaves an incoming change out when it is rejected', () => {
    const theirs = edit(BASE, 'You came.', 'You actually came.');
    const r = mergeScripts(BASE, BASE, theirs);
    const idx = r.chunks.findIndex((c) => c.kind === 'theirs');
    expect(resolveMerge(r.chunks, new Map([[idx, 'ours']]))).toBe(BASE);
  });

  it('reports a clash when both sides rewrote the same line, and resolves it each way', () => {
    const ours = edit(BASE, 'Morning.', 'Morning, sunshine.');
    const theirs = edit(BASE, 'Morning.', 'Go away.');
    const r = mergeScripts(BASE, ours, theirs);
    expect(r.clashes).toBe(1);
    const idx = r.chunks.findIndex((c) => c.kind === 'clash');
    expect(unresolvedClashes(r.chunks, none)).toBe(1);
    expect(() => resolveMerge(r.chunks, none)).toThrow();
    expect(resolveMerge(r.chunks, new Map([[idx, 'ours']]))).toBe(ours);
    expect(resolveMerge(r.chunks, new Map([[idx, 'theirs']]))).toBe(theirs);
    expect(resolveMerge(r.chunks, new Map([[idx, 'both']]))).toContain('Morning, sunshine.\nGo away.');
  });

  it('takes a change both sides made the same way once', () => {
    const both = edit(BASE, 'Mara pours coffee.', 'Mara pours cold coffee.');
    const r = mergeScripts(BASE, both, both);
    expect(r.upToDate).toBe(true);
    expect(resolveMerge(r.chunks, none)).toBe(both);
  });

  it('keeps a scene added on each side, at the end and in the middle', () => {
    const ours = `${BASE}\n\nINT. CAR - NIGHT\n\nThey drive.`;
    const theirs = edit(BASE, 'EXT. ROOF - NIGHT', 'INT. HALL - DAY\n\nFootsteps.\n\nEXT. ROOF - NIGHT');
    const r = mergeScripts(BASE, ours, theirs);
    expect(r.clashes).toBe(0);
    const merged = resolveMerge(r.chunks, none);
    expect(merged).toContain('INT. HALL - DAY');
    expect(merged).toContain('INT. CAR - NIGHT');
    expect(merged.indexOf('INT. HALL - DAY')).toBeLessThan(merged.indexOf('EXT. ROOF - NIGHT'));
  });

  it('merges a cut on one side with an edit elsewhere', () => {
    const ours = edit(BASE, 'Mara pours coffee.\n\n', '');
    const theirs = edit(BASE, 'You came.', 'You came back.');
    const merged = resolveMerge(mergeScripts(BASE, ours, theirs).chunks, none);
    expect(merged).not.toContain('Mara pours coffee.');
    expect(merged).toContain('You came back.');
  });

  it('handles empty texts, and keeps the open script’s Windows line breaks', () => {
    expect(resolveMerge(mergeScripts('', '', 'FADE IN:').chunks, none)).toBe('FADE IN:');
    expect(mergeScripts('A\r\nB', 'A\nB', 'A\nB').upToDate).toBe(true);
    const r = mergeScripts('A\nB\nC', 'A\r\nB\r\nC', 'A\nB2\nC');
    expect(resolveMerge(r.chunks, none, r.eol)).toBe('A\r\nB2\r\nC');
  });

  it('counts only what was taken from the other side', () => {
    const ours = edit(BASE, 'Morning.', 'Morning, sunshine.');
    const theirs = edit(edit(BASE, 'Morning.', 'Go away.'), 'You came.', 'You came back.');
    const r = mergeScripts(BASE, ours, theirs);
    const clash = r.chunks.findIndex((c) => c.kind === 'clash');
    const incoming = r.chunks.findIndex((c) => c.kind === 'theirs');
    expect(takenFromTheirs(r.chunks, new Map([[clash, 'ours']]))).toBe(1);
    expect(takenFromTheirs(r.chunks, new Map([[clash, 'both'], [incoming, 'ours']]))).toBe(1);
    expect(takenFromTheirs(r.chunks, new Map([[clash, 'theirs']]))).toBe(2);
  });
});

describe('word-level clashes inside one line', () => {
  it('combines two edits to different words', () => {
    expect(mergeWords('Mara pours hot coffee slowly.', 'Mara pours cold coffee slowly.', 'Mara pours hot coffee at dawn.')).toBe('Mara pours cold coffee at dawn.');
  });
  it('takes a word both sides changed the same way once', () => {
    expect(mergeWords('a b c', 'a X c', 'a X c d')).toBe('a X c d');
  });
  it('gives up when both rewrote the same word differently', () => {
    expect(mergeWords('Morning.', 'Morning, sunshine.', 'Go away.')).toBeNull();
  });
  it('marks the words a side changed and keeps the text whole', () => {
    const runs = changedWords('Mara pours hot coffee.', 'Mara pours cold coffee.');
    expect(runs.map((r) => r.text).join('')).toBe('Mara pours cold coffee.');
    expect(runs.filter((r) => r.changed).map((r) => r.text)).toEqual(['cold']);
  });
  it('a clash chunk offers the combination and resolves to it', () => {
    const base = 'INT. KITCHEN - DAY\n\nMara pours hot coffee slowly.\n';
    const ours = base.replace('hot', 'cold');
    const theirs = base.replace('slowly', 'at dawn');
    const r = mergeScripts(base, ours, theirs);
    expect(r.clashes).toBe(1);
    const idx = r.chunks.findIndex((c) => c.kind === 'clash');
    expect(resolveMerge(r.chunks, new Map([[idx, 'words']]))).toBe('INT. KITCHEN - DAY\n\nMara pours cold coffee at dawn.\n');
    expect(takenFromTheirs(r.chunks, new Map([[idx, 'words']]))).toBe(1);
  });
  it('a clash on the same word has no combination', () => {
    const r = mergeScripts('A\n\nMorning.\n', 'A\n\nMorning, sunshine.\n', 'A\n\nGo away.\n');
    expect(r.chunks.find((c) => c.kind === 'clash' && c.combined)).toBeUndefined();
  });
});

describe('a block the other side moved', () => {
  const A = 'ONE\n\nalpha beta\ngamma\n\nTWO\n\ndelta';
  const B = 'ONE\n\nTWO\n\ndelta\n\nalpha beta\ngamma';
  it('pairs the cut with the new place', () => {
    const r = mergeScripts(A, A, B);
    const moves = movedBlocks(r.chunks);
    expect(moves.size).toBe(1);
    const [from, to] = [...moves.entries()][0];
    expect(r.chunks[from].kind).toBe('theirs');
    expect(r.chunks[to].kind).toBe('theirs');
  });
  it('does not read one repeated line as a move', () => {
    expect(movedBlocks(mergeScripts('a\n\nx\n\nb', 'a\n\nx\n\nb', 'a\n\nb\n\nx').chunks).size).toBe(0);
  });
});
