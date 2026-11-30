// A screenplay as an RTF or an HTML file, for the places that take neither Fountain nor Final Draft: a word processor,
// an email, a web page. The same parsed lines as every other export; what does not print (notes, boneyard, sections,
// synopses) is left out, forced-element markers are taken off, and Fountain emphasis becomes real bold, italic and underline.
import { parseScript } from './parser';
import { stripPrivate } from './private-text';
import { serializeLine } from './fountain-export';
import { emphasisSegments, type EmphasisSegment } from './emphasis';
import type { LineType } from './types';

export interface FilePart { type: LineType; segments: EmphasisSegment[] }
export interface ScreenplayTitle { title: string; credit?: string; author?: string; draftDate?: string }

const SILENT = new Set<LineType>(['note', 'boneyard', 'section', 'synopsis', 'title']);
const UPPER = new Set<LineType>(['slug', 'character', 'transition', 'dual']);

/** Indent from the left margin, and from the right, in inches, as the PDF export lays a page out. */
const INDENT: Partial<Record<LineType, number>> = { character: 2.2, dual: 2.2, dialogue: 1, parenthetical: 1.6, lyric: 1 };
const RIGHT: Partial<Record<LineType, number>> = { dialogue: 1.5, lyric: 1.5, parenthetical: 1.9 };

function printedText(type: LineType, text: string): string {
  let t = text.trim();
  if (type === 'slug') t = t.replace(/^\.(?=[^.])/, '').replace(/\s*#[\w.-]+#\s*$/, '');
  else if (type === 'character' || type === 'dual') t = t.replace(/^@/, '').replace(/\s*\^\s*$/, '');
  else if (type === 'action') t = text.replace(/\s+$/, '').replace(/^!/, '');
  else if (type === 'transition') t = t.replace(/^>\s*/, '');
  else if (type === 'centered') t = t.replace(/^>\s*/, '').replace(/\s*<$/, '');
  else if (type === 'lyric') t = t.replace(/^~\s*/, '');
  return UPPER.has(type) ? t.toUpperCase() : t;
}

/** The lines that print, in order; runs of blank lines are one. */
export function screenplayParts(content: string): FilePart[] {
  const out: FilePart[] = [];
  let blank = true; // nothing blank at the top
  for (const line of parseScript(stripPrivate(content)).lines) {
    if (SILENT.has(line.type)) continue;
    if (line.type === 'pagebreak') { out.push({ type: 'pagebreak', segments: [] }); blank = true; continue; }
    if (line.type === 'empty' || !line.text.trim()) {
      if (!blank) out.push({ type: 'empty', segments: [] });
      blank = true;
      continue;
    }
    blank = false;
    const text = printedText(line.type, line.type === 'action' ? line.text : serializeLine(line));
    out.push({ type: line.type, segments: emphasisSegments(text).filter((s) => !s.marker) });
  }
  while (out.length && out[out.length - 1].type === 'empty') out.pop();
  return out;
}

// RTF is ASCII: everything else is written as \uN with a "?" for readers that cannot show it.
const rtfText = (s: string): string => s
  .replace(/[\\{}]/g, '\\$&')
  .replace(/\t/g, '\\tab ')
  .replace(/[^\x20-\x7e]/g, (c) => { const n = c.charCodeAt(0); return `\\u${n > 32767 ? n - 65536 : n}?`; });

const twips = (inches: number) => Math.round(inches * 1440);

function rtfRuns(segments: EmphasisSegment[]): string {
  return segments.map((s) => {
    const on = `${s.bold ? '\\b' : ''}${s.italic ? '\\i' : ''}${s.underline ? '\\ul' : ''}`;
    return on ? `{${on} ${rtfText(s.text)}}` : rtfText(s.text);
  }).join('');
}

export function screenplayRtf(content: string, title: ScreenplayTitle): string {
  const body = screenplayParts(content).map((p) => {
    if (p.type === 'pagebreak') return '\\page';
    const align = p.type === 'centered' ? '\\qc' : p.type === 'transition' ? '\\qr' : '\\ql';
    return `\\pard${align}\\li${twips(INDENT[p.type] ?? 0)}\\ri${twips(RIGHT[p.type] ?? 0)} ${rtfRuns(p.segments)}\\par`;
  });
  const center = (s: string) => `\\pard\\qc ${rtfText(s)}\\par`;
  const front = [
    ...Array<string>(14).fill('\\pard\\par'),
    center(title.title.toUpperCase()), '\\pard\\par',
    ...(title.author ? [center(title.credit || 'Written by'), center(title.author)] : []),
    ...(title.draftDate ? ['\\pard\\par', center(title.draftDate)] : []),
    '\\page',
  ];
  // Letter paper, 1.5" left and 1" other margins, 12pt Courier.
  const head = '{\\rtf1\\ansi\\uc1\\deff0{\\fonttbl{\\f0\\fmodern Courier New;}}\\paperw12240\\paperh15840\\margl2160\\margr1440\\margt1440\\margb1440\\f0\\fs24';
  return `${head}\n${[...front, ...body].join('\n')}\n}\n`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function htmlRuns(segments: EmphasisSegment[]): string {
  return segments.map((s) => {
    let t = esc(s.text);
    if (s.underline) t = `<u>${t}</u>`;
    if (s.italic) t = `<em>${t}</em>`;
    if (s.bold) t = `<strong>${t}</strong>`;
    return t;
  }).join('');
}

/** One self-contained page: no scripts, nothing fetched. */
export function screenplayHtml(content: string, title: ScreenplayTitle): string {
  const body = screenplayParts(content).map((p) => {
    if (p.type === 'pagebreak') return '<hr>';
    if (p.type === 'empty') return '<p>&nbsp;</p>';
    return `<p class="${p.type}">${htmlRuns(p.segments)}</p>`;
  });
  const indents = Object.entries(INDENT).map(([k, v]) => `.${k}{margin-left:${v}in;margin-right:${RIGHT[k as LineType] ?? 0}in}`).join('');
  const byline = title.author ? `<p>${esc(title.credit || 'Written by')}<br>${esc(title.author)}</p>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title.title)}</title>
<style>body{font:12pt/1.2 "Courier Prime","Courier New",Courier,monospace;max-width:6in;margin:1in auto;padding:0 16px;color:#000;background:#fff}p{margin:0;white-space:pre-wrap}header{text-align:center;margin-bottom:3em}.centered{text-align:center}.transition{text-align:right}${indents}@media(max-width:600px){.character,.dual,.parenthetical,.dialogue,.lyric{margin-left:12%;margin-right:4%}}</style>
</head>
<body>
<header><h1>${esc(title.title)}</h1>${byline}${title.draftDate ? `<p>${esc(title.draftDate)}</p>` : ''}</header>
<main>
${body.join('\n')}
</main>
</body>
</html>
`;
}
