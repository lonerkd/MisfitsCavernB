import { describe, it, expect } from 'vitest';
import { readScript, EMPTY_READING } from './read-script';

const script = 'INT. KITCHEN - NIGHT\n\nRain on the window.\n\nMAYA\nWe should go.\n\nJONAH\n(quietly)\nNot yet.\n';

describe('readScript', () => {
  it('reads lines, scenes, speakers and issues', () => {
    const r = readScript(script, 'screenplay');
    expect(r.lines.some((l) => l.type === 'slug')).toBe(true);
    expect(r.lines.some((l) => l.type === 'character')).toBe(true);
    expect(r.parsedScenes).toHaveLength(1);
    expect(r.charStats.map((c) => c.name).sort()).toEqual(['JONAH', 'MAYA']);
    expect(Array.isArray(r.lintIssues)).toBe(true);
  });
  it('reads nothing from an empty script', () => {
    expect(readScript('', 'screenplay')).toBe(EMPTY_READING);
  });
  it('survives the trip to a worker and back unchanged (structured clone)', () => {
    const r = readScript(script.repeat(40), 'screenplay');
    expect(structuredClone(r)).toEqual(r);
  });
});
