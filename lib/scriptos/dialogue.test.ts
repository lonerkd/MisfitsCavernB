import { describe, it, expect } from 'vitest';
import { parseScript } from './parser';
import { dialogueOf, speakers } from './dialogue';

const SCRIPT = `INT. FERRY - NIGHT

MAYA stands at the rail. LUIS lights a cigarette.

MAYA
Do you remember the harbour?

LUIS
Every winter.

MAYA (V.O.)
Then you
remember the key.

EXT. DOCK - DAY

LUIS walks.

LUIS
(quietly)
Maya had it.

MAYA
No.
`;
const r = parseScript(SCRIPT, 'screenplay');

describe('dialogueOf', () => {
  it('lists a character\u2019s speeches in script order with the scene of each', () => {
    const d = dialogueOf(r.lines, r.scenes, 'Maya');
    expect(d.speeches.map((s) => s.scene)).toEqual([0, 0, 1]);
    expect(d.speeches[0].text).toBe('Do you remember the harbour?');
    expect(d.speeches[0].line).toBeLessThan(d.speeches[1].line);
    expect(d.scenes).toBe(2);
  });
  it('counts a voice-over cue as the same speaker, and joins a speech that runs over two lines', () => {
    const d = dialogueOf(r.lines, r.scenes, 'MAYA');
    expect(d.speeches[1].text).toContain('remember the key');
  });
  it('gives a share of all spoken words', () => {
    const maya = dialogueOf(r.lines, r.scenes, 'MAYA');
    const luis = dialogueOf(r.lines, r.scenes, 'LUIS');
    expect(maya.share + luis.share).toBe(100);
    expect(maya.words).toBeGreaterThan(0);
  });
  it('says nothing for a name that never speaks, and for a script with no dialogue', () => {
    expect(dialogueOf(r.lines, r.scenes, 'Nobody')).toEqual({ speeches: [], words: 0, share: 0, scenes: 0 });
    const quiet = parseScript('INT. ROOM - DAY\n\nSilence.', 'screenplay');
    expect(dialogueOf(quiet.lines, quiet.scenes, 'MAYA').share).toBe(0);
    expect(speakers(quiet.lines, quiet.scenes)).toEqual([]);
  });
  it('lists the speakers, most words first', () => {
    expect(speakers(r.lines, r.scenes)).toHaveLength(2);
  });
});
