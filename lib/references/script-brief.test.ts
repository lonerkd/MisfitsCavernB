import { describe, expect, it } from 'vitest';
import { ensembleWords, placeWords, scriptBrief } from './script-brief';

const SCRIPT = `INT. MAYA'S KITCHEN - NIGHT

Maya stands in the shadow. Blood on the floor. She screams.

MAYA
Who is there?

EXT. ROOFTOP - DUSK

JONAH
We made it.

MAYA
We did. Kiss me.

INT. MAYA'S KITCHEN - NIGHT

Silence. Maya waits, watching the door. Footsteps.
`;

describe('scriptBrief', () => {
  it('each scene briefs music, stills, clips, films and music videos from its place, time, people and mood', () => {
    const brief = scriptBrief(SCRIPT);
    expect(brief.scenes).toHaveLength(3);
    const first = brief.scenes[0];
    expect(first.mood).toBe('Dread');
    expect(first.characters).toContain('MAYA');
    expect(first.queries.music).toMatch(/dark ambient drones film score/);
    expect(first.queries.stills).toMatch(/kitchen/);
    expect(first.queries.stills).toMatch(/film still/);
    expect(first.queries.clips).toMatch(/film scene/);
    expect(first.queries.films).toMatch(/horror film/);
    expect(first.queries['music-videos']).toMatch(/music video/);
  });

  it('character names and dialogue never become search words', () => {
    const brief = scriptBrief(SCRIPT);
    for (const scene of brief.scenes) {
      for (const q of Object.values(scene.queries)) {
        expect(q.toLowerCase()).not.toContain('maya');
        expect(q.toLowerCase()).not.toContain('jonah');
        expect(q.toLowerCase()).not.toContain('who is there');
      }
    }
    // …but the people are named in the brief itself, for showing.
    expect(brief.characters.map((c) => c.name)).toContain('MAYA');
  });

  it('the whole script briefs its top mood and recurring place', () => {
    const brief = scriptBrief(SCRIPT);
    expect(brief.topMood).toBeTruthy();
    expect(brief.locations[0].scenes).toBe(2);
    expect(brief.queries?.stills).toMatch(/film still/);
    expect(brief.queries?.music).toBeTruthy();
  });

  it('an empty script briefs nothing, honestly', () => {
    const brief = scriptBrief('');
    expect(brief.scenes).toEqual([]);
    expect(brief.topMood).toBeNull();
    expect(brief.queries).toBeNull();
  });
});

describe('placeWords and ensembleWords', () => {
  it('strips possessives, character names and filler from a place', () => {
    expect(placeWords("MAYA'S APARTMENT", ['MAYA'])).toBe('apartment');
    expect(placeWords('THE OLD LIGHTHOUSE', [])).toBe('old lighthouse');
  });
  it('the speaking count frames the picture', () => {
    expect(ensembleWords(0)).toBe('empty place');
    expect(ensembleWords(1)).toBe('solo portrait');
    expect(ensembleWords(2)).toBe('two people');
    expect(ensembleWords(5)).toBe('group of people');
  });
});

describe('scriptBrief with a reading context (3.22)', () => {
  const TEXT = `INT. KITCHEN - NIGHT

SILENCE
Footsteps on the stairs.

MAYA
Who is there?
`;
  it('a name the person said is not a character is not read as one in the brief', () => {
    const without = scriptBrief(TEXT).scenes[0].characters;
    const withVerdict = scriptBrief(TEXT, { rejectedNames: ['SILENCE'] }).scenes[0].characters;
    expect(withVerdict).not.toContain('SILENCE');
    expect(withVerdict).toContain('MAYA');
    // Without the verdict the brief is what it always was (the context is optional).
    expect(scriptBrief(TEXT, undefined).scenes[0].characters).toEqual(without);
  });
});
