import { describe, expect, it } from 'vitest';
import { mergeScripts, resolveMerge, takenFromTheirs, unresolvedClashes, type MergeChoice } from './merge';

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
