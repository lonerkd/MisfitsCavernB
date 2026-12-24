import { describe, expect, it } from 'vitest';
import { scriptToFdx } from './fdx-export';
import { parseFdx } from './import';
import { ScriptParser } from './parser';
import type { StoredScript } from './storage';

// A forced page break (===) leaves as StartsNewPage on the paragraph after it, and comes back the same way.
const fdx = (content: string) => scriptToFdx({ title: 'T', content } as StoredScript);
const body = (xml: string) => xml.slice(xml.indexOf('<Content>'), xml.indexOf('</Content>'));
/** The first text of each paragraph marked to start a new page. */
const marked = (xml: string) => [...body(xml).matchAll(/<Paragraph [^>]*StartsNewPage="Yes"[^>]*>[\s\S]*?<Text>([^<]*)<\/Text>/g)].map((m) => m[1]);
const lines = (content: string) => new ScriptParser(content, 'screenplay').parse().lines.filter((l) => l.text.trim()).map((l) => [l.type, l.text.trim()]);
const START = 'INT. ROOM - DAY\n\nRain.\n\n';

describe('forced page breaks in an exported .fdx', () => {
  it.each([
    ['action', 'She waits.', 'She waits.'],
    ['scene heading', 'INT. CAB - NIGHT', 'INT. CAB - NIGHT'],
    ['cue', 'MARA\nNot tonight.', 'MARA'],
    ['centred line', '> THE END <', 'THE END'],
    ['synopsis', '= She leaves.', '= She leaves.'],
    ['dual dialogue', 'STEEL\nHello.\n\nMAYA ^\nHi.', 'STEEL'],
  ])('marks the %s after the break, writes no ===, and the break comes back', (_, after, text) => {
    const source = `${START}===\n\n${after}\n`;
    const xml = fdx(source);
    expect(marked(xml)).toEqual([text]);
    expect(body(xml)).not.toContain('===');
    const back = lines(parseFdx(xml));
    expect(back.filter(([t]) => t === 'pagebreak')).toHaveLength(1);
    expect(back).toEqual(lines(source));
  });

  it('two breaks in a row are one, and a break with nothing after it writes nothing', () => {
    expect(marked(fdx(`${START}===\n\n===\n\nShe waits.\n`))).toEqual(['She waits.']);
    const trailing = fdx(`${START}===\n`);
    expect(marked(trailing)).toEqual([]);
    expect(body(trailing)).not.toContain('===');
  });

  it('a script with no forced break exports with no StartsNewPage on its paragraphs', () => {
    expect(body(fdx(`${START}MARA\nNot tonight.\n`))).not.toContain('StartsNewPage');
  });
});
