import { describe, expect, it } from 'vitest';
import { parseScript } from './parser';
import { lockSceneNumbers, numbersLocked, ownNumber, sceneNumbers, unlockSceneNumbers, withoutNumber } from './scene-numbers';

const SCRIPT = [
  'INT. KITCHEN - NIGHT', '', 'Maya pours coffee.', '',
  'EXT. PIER - DAY', '', 'Boats rock.', '',
  'INT. CAR - NIGHT', '', 'Rain on the glass.', '',
].join('\n');

const numbersOf = (text: string) => {
  const { lines } = parseScript(text);
  return [...sceneNumbers(lines).values()];
};

describe('scene numbers', () => {
  it('parses one line per line of text, so a heading index is a text line', () => {
    const { lines } = parseScript(SCRIPT);
    expect(lines.length).toBe(SCRIPT.split('\n').length);
    expect(lines[4].type).toBe('slug');
  });

  it('counts 1, 2, 3 while nothing is locked', () => {
    expect(numbersOf(SCRIPT)).toEqual(['1', '2', '3']);
    expect(numbersLocked(parseScript(SCRIPT).lines)).toBe(false);
  });

  it('locks by writing each number into its heading, and unlocks by taking them out', () => {
    const locked = lockSceneNumbers(SCRIPT, parseScript(SCRIPT).lines);
    expect(locked.split('\n')[0]).toBe('INT. KITCHEN - NIGHT #1#');
    expect(locked.split('\n')[8]).toBe('INT. CAR - NIGHT #3#');
    expect(numbersLocked(parseScript(locked).lines)).toBe(true);
    expect(unlockSceneNumbers(locked, parseScript(locked).lines)).toBe(SCRIPT);
  });

  it('gives a scene added to a locked script a letter, so no other number moves', () => {
    const locked = lockSceneNumbers(SCRIPT, parseScript(SCRIPT).lines);
    const added = locked.replace('EXT. PIER - DAY #2#', 'EXT. PIER - DAY #2#\n\nMore.\n\nEXT. BEACH - DAY\n\nSand.\n\nEXT. DUNES - DAY');
    expect(numbersOf(added)).toEqual(['1', '2', '2A', '2B', '3']);
    // At the top: A1, B1.
    const top = `INT. HALL - DAY\n\nSteps.\n\nINT. STAIRS - DAY\n\nUp.\n\n${locked}`;
    expect(numbersOf(top)).toEqual(['A1', 'B1', '1', '2', '3']);
    // After a lettered one: 2A, then 2B.
    expect(numbersOf(locked.replace('#2#', '#2A#').replace('EXT. PIER - DAY #2A#', 'EXT. PIER - DAY #2A#\n\nX.\n\nEXT. ROAD - DAY'))).toEqual(['1', '2A', '2B', '3']);
  });

  it('locking again fixes the letters it gave, and keeps every number already there', () => {
    const locked = lockSceneNumbers(SCRIPT, parseScript(SCRIPT).lines);
    const added = locked.replace('EXT. PIER - DAY #2#', 'EXT. PIER - DAY #2#\n\nMore.\n\nEXT. BEACH - DAY');
    const again = lockSceneNumbers(added, parseScript(added).lines);
    expect(again).toContain('EXT. BEACH - DAY #2A#');
    expect(again).toContain('EXT. PIER - DAY #2#');
  });

  it('reads and strips the marker', () => {
    expect(ownNumber('INT. KITCHEN - NIGHT #12A#')).toBe('12A');
    expect(ownNumber('INT. KITCHEN - NIGHT')).toBeNull();
    expect(withoutNumber('INT. KITCHEN - NIGHT #12A#')).toBe('INT. KITCHEN - NIGHT');
  });
});
