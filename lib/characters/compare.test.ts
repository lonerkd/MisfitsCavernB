import { describe, it, expect } from 'vitest';
import { parseScript } from '@/lib/scriptos/parser';
import { compareCharacters } from './compare';

const TEXT = `INT. FERRY - NIGHT

MAYA (30s) stands at the rail. LUIS (40s) lights a cigarette.

MAYA
Do you remember the harbour?

LUIS
Every winter.

MAYA
Then why did you leave?

EXT. DOCK - DAWN

MAYA
Alone again.

INT. KITCHEN - DAY

LUIS
Nobody here.
`;

describe('comparing two characters', () => {
  const r = parseScript(TEXT, 'screenplay');
  const c = compareCharacters(r.lines, r.scenes, 'MAYA', 'LUIS');

  it('counts each side from the script', () => {
    expect(c.a.lines).toBe(3);
    expect(c.b.lines).toBe(2);
    expect(c.a.scenes).toBe(2);
    expect(c.b.scenes).toBe(2);
    expect(c.a.first).toBe(1);
    expect(c.a.last).toBe(2);
    expect(c.b.last).toBe(3);
  });
  it('finds the scene they share and the exchange between them', () => {
    expect(c.sharedScenes).toEqual([1]);
    expect(c.turns).toBeGreaterThan(0);
    expect(c.strength).toBeGreaterThan(0);
  });
  it('is symmetric in what they share and empty for an unknown name', () => {
    expect(compareCharacters(r.lines, r.scenes, 'LUIS', 'MAYA').sharedScenes).toEqual([1]);
    const none = compareCharacters(r.lines, r.scenes, 'MAYA', 'NOBODY');
    expect(none.b.lines).toBe(0);
    expect(none.sharedScenes).toEqual([]);
    expect(none.b.first).toBeNull();
  });
});
