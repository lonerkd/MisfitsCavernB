import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// 3.89 copy audit, editor panels: an error says what to do (design-language.md, copy rule 5). Pins the strings that used to stop at
// "Could not …", so a later edit that drops the next step shows up here.
const read = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');

describe('editor panels: errors say what to do next', () => {
  it('SoundPanel', () => {
    const s = read('SoundPanel.tsx');
    for (const m of ['Could not search Spotify. Check your connection, then try again.', 'Could not save the track. Try again.', 'Could not save the tags. Try again.', 'Could not tag the song. Try again.', 'Save it from Spotify first.']) expect(s).toContain(m);
  });
  it('ReadingCorrections, ScriptBranches and CompareVersions', () => {
    expect(read('ReadingCorrections.tsx')).toContain('Could not save that. Try again.');
    const b = read('ScriptBranches.tsx');
    expect(b).toContain('Could not make a branch');
    expect(b).toContain('Check your connection, then close this and try again.');
    const c = read('CompareVersions.tsx');
    expect(c).toContain('could not be compared. Pick two others, or try again.');
    expect(c).toContain('Could not compare these two versions. Try again.');
  });
});
