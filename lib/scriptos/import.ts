

import { normalizeScreenplay } from './normalize';
import { serializeBlocks, newBlockId, type Block, type BlockType } from './blocks';
import type { ScriptFormat } from './parser';

const FDX_TYPE_MAP: Record<string, BlockType> = {
  'Scene Heading': 'scene',
  'Action': 'action',
  'Character': 'character',
  'Parenthetical': 'parenthetical',
  'Dialogue': 'dialogue',
  'Transition': 'transition',
  'Shot': 'action',
  'General': 'action',
  'Cast List': 'action',
};

/** Remove tags until none remain, so `<<b>script>` cannot leave a tag behind. */
function stripTags(s: string): string {
  let prev: string;
  do { prev = s; s = s.replace(/<[^>]*>/g, ''); } while (s !== prev);
  return s;
}

function decodeXml(s: string): string {
  return stripTags(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&amp;/g, '&');
}

const textOf = (inner: string): string =>
  [...inner.matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/g)].map((t) => decodeXml(t[1])).join('');
const PARA = String.raw`<Paragraph\b([^>]*[^>/])?>([\s\S]*?)<\/Paragraph>`;

/**
 * The Fountain title-page lines from a <TitlePage>. Our own export labels each paragraph with a
 * `<!--cavern:key=Title-->` comment ('+' continues the key above, an empty key is a generated page that is not
 * imported). A file from Final Draft has no labels: the first paragraph is the title, then credit and author when
 * three or more are centered, and anything else is the contact.
 */
function titlePageLines(xml: string): string[] {
  const tp = xml.match(/<TitlePage\b[\s\S]*?<\/TitlePage>/);
  if (!tp) return [];
  const content = (tp[0].match(/<Content\b[\s\S]*?<\/Content>/) || [''])[0];
  const labelled = /<!--cavern:key=/.test(content);
  const out: string[] = [];
  if (labelled) {
    const re = new RegExp(String.raw`<!--cavern:key=([^>]*?)-->\s*` + PARA, 'g');
    let skipping = false;
    for (const m of content.matchAll(re)) {
      const key = m[1];
      const text = textOf(m[3] || '').replace(/[\r\n\t]+/g, ' ').trim();
      if (key === '') { skipping = true; continue; }
      if (key === '+') { if (!skipping) out.push(`  ${text}`); continue; }
      skipping = false;
      out.push(`${key}:${text ? ' ' + text : ''}`);
    }
    return out;
  }
  const paras = [...content.matchAll(new RegExp(PARA, 'g'))]
    .map((m) => ({ text: textOf(m[2] || '').replace(/[\r\n\t]+/g, ' ').trim(), center: /\bAlignment="Center"/.test(m[1] || '') }))
    .filter((p) => p.text);
  const centered = paras.filter((p) => p.center);
  const keys = ['Title', 'Credit', 'Author'];
  const named = centered.length >= 3 ? centered.slice(0, 3) : centered.length ? centered.slice(0, 1) : [];
  if (centered.length === 2) named.push(centered[1]);
  named.forEach((p, i) => out.push(`${centered.length === 2 && i === 1 ? 'Author' : keys[i]}: ${p.text}`));
  const rest = paras.filter((p) => !named.includes(p));
  rest.forEach((p, i) => out.push(i === 0 ? `Contact: ${p.text}` : `  ${p.text}`));
  return out;
}

/**
 * Final Draft nests paragraphs of their own inside a paragraph (a script note, a scene's summary). They come out
 * first, or the paragraph pattern would end at the nested one and read it in place of the line. Each leaves a mark
 * where it stood: a note is kept as a Fountain [[note]], a summary as a synopsis.
 */
function liftNested(xml: string): { xml: string; asides: string[] } {
  const asides: string[] = [];
  const lift = (inner: string | undefined, wrap: (text: string) => string) => {
    const text = [...(inner || '').matchAll(new RegExp(PARA, 'g'))].map((p) => textOf(p[2] || '')).join(' ').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    asides.push(wrap(text));
    return `<cavern-aside n="${asides.length - 1}"/>`;
  };
  const out = xml
    .replace(/<ScriptNote\b[^>]*?(?:\/>|>([\s\S]*?)<\/ScriptNote>)/g, (_, inner) => lift(inner, (t) => `[[${t.replace(/\]\]/g, '] ]')}]]`))
    .replace(/<SceneProperties\b[^>]*?(?:\/>|>([\s\S]*?)<\/SceneProperties>)/g, (_, inner) => lift(inner, (t) => `= ${t}`));
  return { xml: out, asides };
}

export function parseFdx(xml: string): string {
  const blocks: Block[] = [];
  const title = titlePageLines(xml);
  // Numbers our own export generated (1, 2, 3 for a script that had none) are not the writer's: they are not imported.
  const generatedNumbers = /<!--cavern:autonumbered-->/.test(xml);
  // The title page is not body text: its keys go to the top of the script (above), the paragraphs never into the body.
  xml = xml.replace(/<TitlePage\b[\s\S]*?<\/TitlePage>/g, '');
  // Nor are the running header and footer: they are paragraphs too, and would arrive as lines ("Draft 3", a lone ".").
  xml = xml.replace(/<HeaderAndFooter\b[^>]*?(?:\/>|>[\s\S]*?<\/HeaderAndFooter>)/g, '');
  const lifted = liftNested(xml);
  xml = lifted.xml;
  // Held until the element (or the whole speech) they belong to has ended, so none lands between a cue and its lines.
  let waiting: string[] = [];
  const flush = () => {
    for (const text of waiting) blocks.push({ id: newBlockId(), type: 'action', text: '' }, { id: newBlockId(), type: 'action', text }, { id: newBlockId(), type: 'action', text: '' });
    waiting = [];
  };
  const tokenRe = new RegExp(String.raw`<DualDialogue\b[^>]*>([\s\S]*?)<\/DualDialogue>|` + PARA, 'g');
  const push = (attrs: string, inner: string, dualSecond: { on: boolean }) => {
    const typeName = (attrs.match(/\bType="([^"]*)"/) || [, 'General'])[1] as string;
    const type = FDX_TYPE_MAP[typeName] || 'action';
    if (type !== 'dialogue' && type !== 'parenthetical') flush();
    waiting.push(...[...inner.matchAll(/<cavern-aside n="(\d+)"\/>/g)].map((a) => lifted.asides[Number(a[1])]));
    let text = textOf(inner).replace(/[\r\n\t]+/g, ' ').trim();
    if (!text) return;
    // A paragraph forced onto a new page becomes the script's own page break before it. Inside a speech the break goes
    // above the cue, so it cannot part the speaker from their lines. Nothing needs breaking off the first paragraph.
    if (/\bStartsNewPage="Yes"/.test(attrs) && blocks.length) {
      const inSpeech = type === 'dialogue' || type === 'parenthetical';
      const cue = inSpeech ? blocks.map((b) => b.type).lastIndexOf('character') : -1;
      const at = cue >= 0 ? cue : blocks.length;
      if (at > 0) blocks.splice(at, 0, { id: newBlockId(), type: 'action', text: '' }, { id: newBlockId(), type: 'action', text: '===' }, { id: newBlockId(), type: 'action', text: '' });
    }
    // A scene number Final Draft holds apart from the heading (Number="12A") is written back as a typed number (#12A#).
    const num = type === 'scene' && !generatedNumbers ? (attrs.match(/\bNumber="([^"]+)"/) || [])[1]?.replace(/[^\w.-]/g, '') : undefined;
    if (num && !/#[\w.-]+#\s*$/.test(text) && !text.toUpperCase().startsWith(num.toUpperCase() + '.') && !text.toUpperCase().startsWith(num.toUpperCase() + ' ')) text += ` #${num}#`;
    if (type === 'character' && dualSecond.on) text += ' ^';
    // Centered text is a real FDX alignment; Fountain writes it > like this <.
    if (/\bAlignment="Center"/.test(attrs) && type === 'action' && !/^>.*<$/.test(text)) text = `> ${text} <`;
    // Centered text and Fountain sections and synopses are paragraphs of their own, as the writer set them apart.
    const alone = type === 'action' && (/^>.*<$/.test(text) || (typeName === 'General' && /^(#|=(?![=\s]))/.test(text)));
    if (alone && blocks.length) blocks.push({ id: newBlockId(), type: 'action', text: '' });
    blocks.push({ id: newBlockId(), type, text });
    if (alone) blocks.push({ id: newBlockId(), type: 'action', text: '' });
  };
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(xml))) {
    if (m[1] !== undefined) {
      // Both speakers of a dual dialogue: the second cue is the one that carries the caret.
      let cues = 0;
      for (const p of m[1].matchAll(new RegExp(PARA, 'g'))) {
        const isCue = /\bType="Character"/.test(p[1] || '');
        if (isCue) cues++;
        push(p[1] || '', p[2] || '', { on: isCue && cues === 2 });
      }
    } else {
      push(m[2] || '', m[3] || '', { on: false });
    }
  }
  flush();
  const bodyText = blocks.length ? serializeBlocks(blocks) : '';
  if (!title.length) return bodyText;
  return `${title.join('\n')}\n${bodyText ? '\n' + bodyText : ''}`;
}

export function importToContent(text: string, filename: string): { content: string; format: ScriptFormat } {
  const lower = filename.toLowerCase();
  const isFdx = lower.endsWith('.fdx') || /<FinalDraft\b/i.test(text) || /<Paragraph\b[^>]*Type=/i.test(text);
  if (isFdx) {
    const content = parseFdx(text);
    if (content) return { content, format: 'screenplay' };
  }
  // A Fountain file is already what the parser reads, natively and losslessly: forced
  // headings, the title page, sections, synopses, notes and boneyard. Only the line endings
  // are made uniform; nothing is rewritten.
  if (lower.endsWith('.fountain')) return { content: text.replace(/\r\n?/g, '\n'), format: 'screenplay' };
  return { content: normalizeScreenplay(text), format: 'screenplay' };
}
