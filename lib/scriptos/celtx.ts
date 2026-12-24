// Celtx import (wishlist 4.9, BACKLOG 3.56). A desktop Celtx project (1.x to 2.9; the web app exports .fdx itself) is a
// Zip with project.rdf and each script as HTML, script-*.html, its paragraphs classed by element: sceneheading, action,
// character, dialog, parenthetical, transition, shot, act. They are read as the same paragraphs a Final Draft file has, so
// forced headings, cues and the rest follow one set of rules. Celtx's notes and breakdown (in the RDF) are not read.
import { parseFdx } from './import';
import { bytesOf, entriesOf } from './zip';

const TYPES: Record<string, string> = {
  sceneheading: 'Scene Heading', action: 'Action', character: 'Character', dialog: 'Dialogue',
  parenthetical: 'Parenthetical', transition: 'Transition', shot: 'Shot', act: 'General',
};
/** Celtx shows these in capitals by its stylesheet and keeps them as typed. */
const CAPITALS = new Set(['sceneheading', 'character', 'transition', 'shot', 'act']);
const SCRIPT_FILE = /(^|\/)script-[^/]*\.html?$/i;

const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function paragraphs(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: string[] = [];
  for (const el of doc.querySelectorAll('p')) {
    const cls = [...el.classList].find((c) => c in TYPES) ?? 'action';
    // The file's own line breaks are only wrapping; a <br> is the writer's.
    for (const br of el.querySelectorAll('br')) br.replaceWith('\u0000');
    const parts = (el.textContent ?? '').split('\u0000').map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const lines = cls === 'action' || cls === 'dialog' ? parts : parts.length ? [parts.join(' ')] : [];
    for (let line of lines) {
      if (CAPITALS.has(cls)) line = line.toUpperCase();
      if (cls === 'act') line = `# ${line}`;
      out.push(`<Paragraph Type="${TYPES[cls]}"><Text>${escape(line)}</Text></Paragraph>`);
    }
  }
  return out;
}

/** The script inside a .celtx file, as Fountain text, and how many other scripts the project holds. Throws with a reason a person can read. */
export async function celtxScript(buf: Uint8Array): Promise<{ text: string; others: number }> {
  const found: string[][] = [];
  for (const e of entriesOf(buf, 'Celtx')) {
    if (!SCRIPT_FILE.test(e.name)) continue;
    const paras = paragraphs(new TextDecoder('utf-8').decode(await bytesOf(buf, e)));
    if (paras.length) found.push(paras);
  }
  if (!found.length) throw new Error('there is no script inside it');
  const size = (p: string[]) => p.join('').length;
  found.sort((a, b) => size(b) - size(a));
  return { text: parseFdx(found[0].join('\n')), others: found.length - 1 };
}
