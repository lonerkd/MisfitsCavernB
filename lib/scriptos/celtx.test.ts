import { beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error jsdom ships no type declarations; only its DOMParser is used here.
import { JSDOM } from 'jsdom';
import { celtxScript } from './celtx';
import { ScriptParser } from './parser';
import { zip } from './zip-fixture';

// The layout of a desktop Celtx (1.x to 2.9) project: a Zip with project.rdf and each script as script-*.html, its
// paragraphs classed by element. Built here: no file written by Celtx itself was available.
beforeAll(() => { vi.stubGlobal('DOMParser', new JSDOM('').window.DOMParser); });

const p = (cls: string, text: string) => `<p class="${cls}">${text}</p>\n`;
const html = (body: string) => `<!DOCTYPE html>\n<html><head><title>x</title></head><body>\n${body}</body></html>`;
const file = (scripts: Record<string, string>, deflate = false) =>
  zip([{ name: 'project.rdf', text: '<rdf:RDF/>', deflate }, ...Object.entries(scripts).map(([name, body]) => ({ name, text: html(body), deflate }))]);
const lines = (text: string) => new ScriptParser(text, 'screenplay').parse().lines.filter((l) => l.text.trim()).map((l) => [l.type, l.text.trim()]);

describe('Celtx import', () => {
  it('reads every element, with headings, cues and transitions in capitals as Celtx shows them', async () => {
    const got = await celtxScript(await file({ 'script-a1.html':
      p('sceneheading', 'int. harbour - night') + p('action', 'Maya&nbsp;looks <span style="font-weight:bold">out</span> &amp;\nwaits.') +
      p('character', 'maya') + p('parenthetical', '(low)') + p('dialog', 'Not again &mdash; caf&eacute;.') +
      p('transition', 'cut to:') + p('shot', 'close on the rope') + p('act', 'act two') }, true));
    expect(lines(got.text)).toEqual([
      ['slug', 'INT. HARBOUR - NIGHT'], ['action', 'Maya looks out & waits.'], ['character', 'MAYA'], ['parenthetical', '(low)'],
      ['dialogue', 'Not again — café.'], ['transition', 'CUT TO:'], ['action', 'CLOSE ON THE ROPE'], ['section', '# ACT TWO'],
    ]);
    expect(got.others).toBe(0);
  });

  it('keeps a line break inside action as two lines, and skips empty paragraphs', async () => {
    const got = await celtxScript(await file({ 'script-a.html': p('sceneheading', 'EXT. PIER - DAY') + p('action', 'First.<br>Second.<br>') + p('action', '<br>') }));
    expect(lines(got.text).map(([, t]) => t)).toEqual(['EXT. PIER - DAY', 'First.', 'Second.']);
  });

  it('takes the longest script of a project that holds several, and counts the others', async () => {
    const got = await celtxScript(await file({ 'script-new.html': p('action', '<br>'), 'script-a.html': p('action', 'Short.'), 'script-b.html': p('action', 'Longer.') + p('action', 'Draft.') }));
    expect(got.text).toContain('Longer.');
    expect(got.text).not.toContain('Short.');
    expect(got.others).toBe(1); // the empty one is not a script
  });

  it('says why a file cannot be read', async () => {
    await expect(celtxScript(new TextEncoder().encode('plain text, not a zip'))).rejects.toThrow(/no Zip directory/);
    await expect(celtxScript(await zip([{ name: 'project.rdf', text: '<rdf:RDF/>' }]))).rejects.toThrow(/no script/);
  });
});
