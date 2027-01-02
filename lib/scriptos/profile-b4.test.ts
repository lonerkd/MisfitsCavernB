import { describe, expect, it } from 'vitest';
import { documentProfile } from './decode';
import { parseScript } from './parser';

// B4, the first pieces of the document profile, and the grammar facts found by reading hand-written scripts
// (corpus/handwritten). Each case says what a reader would say; none was fitted to the seeded generator.
const types = (src: string) => parseScript(src).lines.filter((l) => l.type !== 'empty').map((l) => l.type);
const HEAD = 'INT. BUNKER - NIGHT\n';

describe('the document profile: does this script use blank lines at all?', () => {
  const obs = (src: string) => src.split('\n').map((t) => ({ text: t.trim(), kind: t.trim() ? 'free' : 'empty', prevBlank: false, next: '' })) as never;

  it('a script with blank lines between its elements is not tight', () => {
    expect(documentProfile(obs('A\n\nB\n\nC\n\nD\n\nE\n\nF\n\nG\n')).tight).toBe(false);
  });
  it('a script with none (pasted from another editor) is tight', () => {
    expect(documentProfile(obs('A\nB\nC\nD\nE\nF\nG\nH\nI\nJ\nK\nL')).tight).toBe(true);
  });
  it('a trailing newline (a final empty line) does not count against a script with no blank lines', () => {
    expect(documentProfile(obs('A\nB\nC\nD\nE\nF\nG\nH\nI\nJ\n')).tight).toBe(true);
    expect(documentProfile(obs('\nA\nB\nC\nD\nE\nF\nG\nH\nI\nJ\n\n')).tight).toBe(true);
    expect(documentProfile(obs('A\nB\nC\nD\nE\n\nF\nG\nH\nI\nJ\n')).tight).toBe(false); // a real blank line in the middle still counts
  });
  it('a short snippet is never called tight: there is too little to tell', () => {
    expect(documentProfile(obs('A\nB\nC')).tight).toBe(false);
  });
});

describe('in a script with no blank lines, a cue straight after a speech is still a cue', () => {
  const tight = [
    HEAD + 'A radio crackles.',
    'MAN #1', 'We should go.',
    "WOMAN'S VOICE (ON RADIO)", 'Stay where you are.',
    'MAN #1', 'Understood.',
    'WOMAN', 'Good.',
    'MAN #1', 'Moving.',
  ].join('\n');

  it('reads every cue and every speech', () => {
    expect(types(tight)).toEqual(['slug', 'action', 'character', 'dialogue', 'character', 'dialogue', 'character', 'dialogue', 'character', 'dialogue', 'character', 'dialogue']);
  });

  it('a single-word cue after a speech is a cue, not more dialogue', () => {
    const r = parseScript(tight).lines.filter((l) => l.type === 'character').map((l) => l.text);
    expect(r).toContain('WOMAN');
  });

  it('the same script written the usual way reads the same', () => {
    expect(types(tight.split('\n').join('\n\n').replace(/\n\n(?=(?:We|Stay|Understood|Good|Moving))/g, '\n'))).toEqual(types(tight));
  });
});

describe('a line that opens with a character\'s name and goes on to narrate is action', () => {
  it('"Maya ducks." after a speech with no blank line is action; "Maya, wait." is her being spoken to', () => {
    const src = [HEAD + 'MAYA', 'We should go.', 'Maya ducks under a beam.', 'MAYA', 'Now.', 'DOUG', 'Maya, wait.', 'MAYA', 'What?', 'DOUG', 'Nothing.', 'MAYA', 'Fine.'].join('\n');
    const read = parseScript(src).lines;
    expect(read.find((l) => l.text === 'Maya ducks under a beam.')?.type).toBe('action');
    expect(read.find((l) => l.text === 'Maya, wait.')?.type).toBe('dialogue');
  });
});

describe('what cannot be a cue', () => {
  it('a caps line with a scene heading right under it has no speech under it', () => {
    expect(types('INT. A - NIGHT\n\nMAN\nWe should go.\n\nTWO HOURS LATER\nINT. B - DAWN\n\nMAN\nOk.\n')).toEqual(['slug', 'character', 'dialogue', 'action', 'slug', 'character', 'dialogue']);
  });

  it('a time card on a line of its own is narration, and ends a speech even with no blank line above it', () => {
    for (const card of ['TWO HOURS LATER', 'MOMENTS LATER', 'THE NEXT MORNING', 'MEANWHILE', 'LATER', 'THAT NIGHT']) {
      const read = parseScript(`INT. A - NIGHT\nMAN\nWe should go.\n${card}\nINT. B - DAWN\n`).lines;
      expect(read.find((l) => l.text === card)?.type, card).toBe('action');
    }
  });

  it('but shouting the same words in a speech is still speech', () => {
    expect(types('INT. A - NIGHT\n\nMAN\nSEE YOU LATER.\n')).toEqual(['slug', 'character', 'dialogue']);
  });
});

describe('transitions to black and white, however the writer qualifies them', () => {
  it('SMASH CUT TO BLACK. and its relatives are transitions', () => {
    for (const t of ['SMASH CUT TO BLACK.', 'MATCH CUT TO WHITE', 'HARD CUT TO BLACK', 'SLOW FADE TO BLACK.', 'DISSOLVE TO WHITE', 'CUT TO BLACK']) {
      const read = parseScript(`INT. A - NIGHT\n\nMaya waits.\n\n${t}\n\nINT. B - DAY\n`).lines;
      expect(read.find((l) => l.text === t)?.type, t).toBe('transition');
    }
  });
  it('a sentence that merely mentions black is not', () => {
    const read = parseScript('INT. A - NIGHT\n\nThe room cuts to black as the lights fail.\n').lines;
    expect(read.find((l) => l.text.startsWith('The room'))?.type).toBe('action');
  });
});

describe('how this script writes its cues: plain title case', () => {
  const titleCase = [
    'INT. KITCHEN - DAY', '', 'Maya', 'Did you eat?', '', 'Ben', 'Not yet.', '', 'A hush. Maya opens the fridge.', '',
    'Maya', 'There is nothing in here.', '', 'Ben', 'Then we order.',
  ].join('\n');

  it('a short name that heads block after block is a cue, whatever its casing', () => {
    expect(types(titleCase)).toEqual(['slug', 'character', 'dialogue', 'character', 'dialogue', 'action', 'character', 'dialogue', 'character', 'dialogue']);
  });

  it('the cast holds them (in capitals, as the cast does), and the sentence that opens with a name is still action', () => {
    const r = parseScript(titleCase);
    expect(r.characters.map((c) => c.name).sort()).toEqual(['BEN', 'MAYA']);
    expect(r.lines.find((l) => l.text.startsWith('A hush'))?.type).toBe('action');
  });

  it('a name that appears once, between two that recur, is the other half of the exchange', () => {
    const src = ['INT. A - DAY', '', 'Maya', 'Hello there.', '', 'Ben', 'Hi.', '', 'Maya', 'Coffee?'].join('\n');
    expect(parseScript(src).lines.filter((l) => l.type === 'character').map((l) => l.text)).toEqual(['Maya', 'Ben', 'Maya']);
  });

  it('a lone word is not a cue: one occurrence proves nothing', () => {
    const src = ['INT. A - DAY', '', 'Silence', 'Nobody moves for a long moment.', '', 'Maya waits.'].join('\n');
    expect(types(src)).toEqual(['slug', 'action', 'action', 'action']);
  });

  it('a name that heads a block but ends in punctuation, or is a time word, is not taken for a cue', () => {
    const src = ['INT. A - DAY', '', 'Later.', 'They are gone.', '', 'Later.', 'They are back.', '', 'Morning', 'Light fills the room.', '', 'Morning', 'Light fills it again.'].join('\n');
    expect(parseScript(src).lines.some((l) => l.type === 'character')).toBe(false);
  });
});

describe('the cast is who the reading says speaks', () => {
  it('a cue whose only line is shouted in capitals is in the cast (the line and the cast agree)', () => {
    const src = 'INT. A - NIGHT\n\nMAYA\nWe should go.\n\nTHE VOICE\nWELCOME BACK.\n';
    const r = parseScript(src);
    expect(r.lines.find((l) => l.text === 'THE VOICE')?.type).toBe('character');
    expect(r.characters.map((c) => c.name)).toContain('THE VOICE');
  });

  it('a numbered extra keeps its #: COP #1 is not COP 1', () => {
    const src = 'INT. A - NIGHT\n\nCOP #1\nYou hear that?\n\nCOP #2\nYeah.\n';
    expect(parseScript(src).characters.map((c) => c.name).sort()).toEqual(['COP #1', 'COP #2']);
  });

  it('in a script with no blank lines, caps action is not mistaken for a cast member', () => {
    const src = ['INT. LAB - NIGHT', 'A machine hums.', 'VOSS', 'Is that normal?', 'HALE', 'No.', 'THE DOOR EXPLODES.', 'Smoke fills the room.', 'VOSS', 'Run.', 'HALE', 'Go.', 'A beat passes.'].join('\n');
    expect(parseScript(src).characters.map((c) => c.name).sort()).toEqual(['HALE', 'VOSS']);
  });

  it('a name the project already knows stays in the cast even when this draft has no line for them yet', () => {
    const r = parseScript('INT. A - DAY\n\nMAYA\nHi.\n', 'screenplay', undefined, { context: { characters: ['Ben'] } });
    expect(r.characters.map((c) => c.name).sort()).toEqual(['BEN', 'MAYA']);
  });

  it('NAME: speech on one line is a podcast\u2019s way of writing, so the format decides: speakers under the podcast format, plain action under a screenplay (BACKLOG 3.35)', () => {
    const src = 'INT. STUDIO - NIGHT\n\nHOST: Welcome back.\nGUEST: Thanks.\n';
    expect(parseScript(src, 'podcast').characters.map((c) => c.name).sort()).toEqual(['GUEST', 'HOST']);
    expect(parseScript(src).characters).toEqual([]);
  });
});


describe('review fixes: forced cues and shouted speech', () => {
  it('a forced Fountain cue is in the cast it speaks in', () => {
    const r = parseScript('INT. ROOM - DAY\n\n@mc\nHello there.\n\nINT. HALL - DAY\n\n@mc\nAgain.\n');
    expect(r.lines.some((l) => l.type === 'character')).toBe(true);
    expect(r.characters.map((c) => c.name.toUpperCase())).toContain('MC');
  });
  it('a recurring title-case cue whose speech is shouted is still a cue', () => {
    const r = parseScript('INT. ROOM - DAY\n\nMaya\nSTOP!\n\nBen\nNo.\n\nMaya\nGO NOW.\n');
    expect(r.characters.map((c) => c.name.toUpperCase())).toContain('MAYA');
  });
});

describe('a script that writes its headings as PLACE - TIME with no INT./EXT.', () => {
  const bare = ['KITCHEN - NIGHT', '', 'Maya stirs a pot.', '', 'MAYA', 'Soon.', '', 'GARAGE - DAY', '', 'Tools everywhere.', '', 'ROOFTOP - DAWN', '', 'Wind.', '', 'BEDROOM - NIGHT', '', 'She sleeps.'].join('\n');
  it('reads each one as a scene heading', () => {
    expect(parseScript(bare).lines.filter((l) => l.type === 'slug').map((l) => l.text.trim())).toEqual(['KITCHEN - NIGHT', 'GARAGE - DAY', 'ROOFTOP - DAWN', 'BEDROOM - NIGHT']);
  });
  it('leaves a script that has INT./EXT. headings, and a lone PLACE - TIME line, as it was', () => {
    const mixed = 'INT. KITCHEN - NIGHT\n\nMaya stirs.\n\nGARAGE - DAY\n\nTools.\n\nROOFTOP - DAWN\n\nWind.\n\nBEDROOM - NIGHT\n\nSleeps.';
    expect(parseScript(mixed).lines.filter((l) => l.type === 'slug')).toHaveLength(1);
    expect(parseScript('KITCHEN - NIGHT\n\nMaya stirs a pot.\n\nMAYA\nSoon.').lines.filter((l) => l.type === 'slug')).toHaveLength(0);
  });
});

describe('a script that writes its own transition words', () => {
  const own = ['INT. A - DAY', '', 'Maya stirs.', '', 'LAP DISSOLVE', '', 'INT. B - DAY', '', 'Tools.', '', 'LAP DISSOLVE', '', 'INT. C - DAY', '', 'Wind.', '', 'LAP DISSOLVE', '', 'INT. D - DAY', '', 'Sleeps.'].join('\n');
  it('reads the repeated line before each heading as a transition', () => {
    expect(parseScript(own).lines.filter((l) => l.type === 'transition')).toHaveLength(3);
  });
  it('leaves a line said only twice, and one not before a heading, as it was', () => {
    const twice = own.replace('LAP DISSOLVE', 'LAP DISSOLVE').split('\n').slice(0, 17).join('\n');
    expect(parseScript(twice).lines.filter((l) => l.type === 'transition')).toHaveLength(0);
    const notBefore = ['INT. A - DAY', '', 'LAP DISSOLVE', '', 'Tools.', '', 'LAP DISSOLVE', '', 'Wind.', '', 'LAP DISSOLVE', '', 'Sleeps.'].join('\n');
    expect(parseScript(notBefore).lines.filter((l) => l.type === 'transition')).toHaveLength(0);
  });
});
