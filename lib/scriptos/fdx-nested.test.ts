import { describe, expect, it } from 'vitest';
import { parseFdx } from './import';
import { ScriptParser } from './parser';

// Final Draft nests paragraphs of their own inside a paragraph: a script note, and a scene heading's summary.
const doc = (body: string) => `<FinalDraft DocumentType="Script"><Content>${body}</Content></FinalDraft>`;
const p = (type: string, text: string, inner = '') => `<Paragraph Type="${type}">${inner}<Text>${text}</Text></Paragraph>`;
const note = '<ScriptNote ID="1"><Paragraph><Text>Check the prop.</Text></Paragraph></ScriptNote>';
const summary = '<SceneProperties Length="1/8" Page="1"><Summary><Paragraph><Text>She arrives.</Text></Paragraph></Summary></SceneProperties>';

describe('an .fdx with paragraphs nested inside a paragraph', () => {
  it('keeps the line a script note is attached to', () => {
    const out = parseFdx(doc(p('Scene Heading', 'INT. BAR - NIGHT') + p('Action', 'Mara pours a drink.', note)));
    expect(out).toContain('Mara pours a drink.');
    expect(out).toContain('[[Check the prop.]]');
    expect(out.indexOf('[[Check')).toBeGreaterThan(out.indexOf('Mara pours'));
  });
  it('keeps a scene heading that carries a summary, without the summary as a line', () => {
    const out = parseFdx(doc(p('Scene Heading', 'INT. BAR - NIGHT', summary) + p('Action', 'Rain.')));
    expect(out).toContain('INT. BAR - NIGHT');
    expect(out).toContain('= She arrives.');
    expect(out).toContain('Rain.');
  });

  it('does not come between a cue and its lines when the note is on the cue', () => {
    const out = parseFdx(doc(p('Scene Heading', 'INT. BAR - NIGHT') + p('Character', 'MARA', note) + p('Dialogue', 'Not tonight.') + p('Action', 'She leaves.')));
    const types = new ScriptParser(out, 'screenplay').parse().lines.filter((l) => l.text.trim()).map((l) => [l.type, l.text.trim()]);
    expect(types.slice(1, 3)).toEqual([['character', 'MARA'], ['dialogue', 'Not tonight.']]);
    expect(out.indexOf('[[Check')).toBeGreaterThan(out.indexOf('Not tonight.'));
    expect(out.indexOf('[[Check')).toBeLessThan(out.indexOf('She leaves.'));
  });

  it('does not import the page header or footer as script lines', () => {
    const chrome = '<HeaderAndFooter HeaderVisible="Yes"><Header><Paragraph Alignment="Right"><DynamicLabel Type="Page #"/><Text>.</Text></Paragraph></Header><Footer><Paragraph><Text>Draft 3</Text></Paragraph></Footer></HeaderAndFooter>';
    const out = parseFdx(`<FinalDraft><Content>${p('Action', 'Rain.')}</Content>${chrome}</FinalDraft>`);
    expect(out.trim()).toBe('Rain.');
  });

  const forced = (type: string, text: string) => `<Paragraph Type="${type}" StartsNewPage="Yes"><Text>${text}</Text></Paragraph>`;
  const lines = (body: string) => new ScriptParser(parseFdx(doc(body)), 'screenplay').parse().lines.filter((l) => l.text.trim()).map((l) => [l.type, l.text.trim()]);

  it('keeps a forced page break, and none before the first line', () => {
    expect(lines(forced('Action', 'Rain.') + forced('Scene Heading', 'INT. CAB - DAY'))).toEqual([['action', 'Rain.'], ['pagebreak', '==='], ['slug', 'INT. CAB - DAY']]);
  });

  it('puts a break forced inside a speech above the cue, so the speech stays whole', () => {
    const got = lines(p('Action', 'Rain.') + p('Character', 'MARA') + forced('Dialogue', 'Not tonight.'));
    expect(got).toEqual([['action', 'Rain.'], ['pagebreak', '==='], ['character', 'MARA'], ['dialogue', 'Not tonight.']]);
  });
});
