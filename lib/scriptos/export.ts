import { numbersLocked, sceneNumbers, withoutNumber } from './scene-numbers';
import { StoredScript } from './storage';
import { parseScript } from './parser';
import { stripPrivate } from './private-text';
import { serializeFountain } from './fountain-export';
import { readingFormat } from './reading-format';

/** The export choices a script's format offers: Final Draft (.fdx) has no elements for podcast, copy, video, prose, game or outline scripts.
 *  A video script also offers its publish package; an article offers the publish-ready Markdown and HTML files;
 *  a game script offers its build sheet (BACKLOG 3.51). Fountain is a screenplay notation, so none of them offer it. */
export function exportChoicesFor(format: string | null | undefined): string[] {
  const f = readingFormat(format);
  if (f === 'screenplay') return ['fountain', 'fdx', 'pdf', 'rtf', 'webpage', 'txt', 'srt', 'vtt'];
  if (f === 'video-script') return ['pdf', 'publish', 'txt'];
  if (f === 'prose') return ['pdf', 'md', 'html', 'txt'];
  if (f === 'game-script') return ['pdf', 'build', 'txt'];
  return ['pdf', 'txt', 'fountain'];
}

/** The menu words for an export choice (some choices are packages, not file extensions). */
export function exportChoiceLabel(choice: string): string {
  switch (choice) {
    case 'fountain': return 'Fountain (.fountain)';
    case 'fdx': return 'Final Draft (.fdx)';
    case 'pdf': return 'PDF';
    case 'txt': return 'Text (.txt)';
    case 'rtf': return 'Rich Text (.rtf)';
    case 'webpage': return 'Web page (.html)';
    case 'srt': return 'Subtitles, estimated times (.srt)';
    case 'vtt': return 'Subtitles, estimated times (.vtt)';
    case 'publish': return 'Publish package (.md)';
    case 'build': return 'Build sheet (.md)';
    case 'md': return 'Markdown (.md)';
    case 'html': return 'HTML article (.html)';
    default: return choice.toUpperCase();
  }
}

/** Fountain is a screenplay notation: only a screenplay-read script is re-emitted through it. */
export function reemitsAsFountain(format: string | null | undefined): boolean {
  return readingFormat(format) === 'screenplay';
}

export function exportScriptAsText(script: StoredScript, format: 'txt' | 'fountain' = 'txt'): void {
  // '.fountain' downloads a canonically-formatted Fountain document — parse and
  // re-emit — rather than a raw dump, so the file is clean and round-trips.
  // '.txt' is the author's source verbatim, and so is any non-screenplay format (podcast, ad copy, video, prose,
  // game, outline): re-emitting those through screenplay rules would turn their sections into scene headings.
  const text = format === 'fountain' && reemitsAsFountain(script.format) ? serializeFountain(parseScript(script.content).lines) : script.content;
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${script.title.replace(/[^a-z0-9]/gi, '_')}.${format}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** The Final Draft writer is large and only needed here, so it loads when an .fdx is asked for. */
export async function exportScriptAsFdx(script: StoredScript): Promise<void> {
  const { scriptToFdx } = await import('./fdx-export');
  const fdxXml = scriptToFdx(script);
  const blob = new Blob([fdxXml], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${script.title.replace(/[^a-z0-9]/gi, '_')}.fdx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** jsPDF is large and only needed here, so it loads when a PDF is asked for. */
export async function exportScriptAsPdf(script: StoredScript, titlePage?: { title?: string; credit?: string; author?: string; draftDate?: string }): Promise<void> {
  const f = readingFormat(script.format);
  if (f === 'video-script' || f === 'prose' || f === 'game-script') {
    // These print in their own shape through the print kit (a shooting layout for video, an article for
    // prose, a beat table per part for a game script), in the browser's print dialog — which also prints
    // any language as written, unlike jsPDF's fonts.
    const generated = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    const { videoScriptDoc, proseArticleDoc, gameScriptDoc } = await import('./format-export');
    const { printDocument } = await import('@/lib/print/print');
    const doc = f === 'video-script'
      ? videoScriptDoc(script, generated, titlePage?.title)
      : f === 'prose'
        ? proseArticleDoc(script, generated, titlePage?.title)
        : gameScriptDoc(script, generated, titlePage?.title);
    if (!printDocument(doc)) throw new Error('Could not open the print dialog here.');
    return;
  }
  if (!reemitsAsFountain(script.format)) {
    const { exportDocumentPdf } = await import('./export-document-pdf');
    return exportDocumentPdf(script, titlePage);
  }
  const { jsPDF } = await import('jspdf');
  const result = parseScript(stripPrivate(script.content));

  const doc = new jsPDF({ unit: 'in', format: 'letter' });
  doc.setFont('courier', 'normal');
  doc.setFontSize(12);

  const PAGE_HEIGHT = 11;
  const TOP_MARGIN = 1;
  const BOTTOM_MARGIN = 1;
  const LEFT_MARGIN = 1.5;
  const LINE_HEIGHT = 12 / 72 * 1.2;
  const CONTENT_BOTTOM = PAGE_HEIGHT - BOTTOM_MARGIN;

  const ELEMENT_LEFT: Record<string, number> = {
    slug: LEFT_MARGIN,
    action: LEFT_MARGIN,
    character: LEFT_MARGIN + 2.2,
    dialogue: LEFT_MARGIN + 1.0,
    parenthetical: LEFT_MARGIN + 1.6,
    transition: 5.5,
    note: LEFT_MARGIN,
  };
  const ELEMENT_WIDTH: Record<string, number> = {
    slug: 6,
    action: 6,
    character: 3,
    dialogue: 3.5,
    parenthetical: 2.5,
    transition: 2,
    note: 6,
  };

  let y = TOP_MARGIN;
  let pageNum = 1;

  const newPage = () => {
    doc.addPage();
    pageNum += 1;
    doc.setFontSize(10);
    doc.text(`${pageNum}.`, 7.5, 0.6, { align: 'right' });
    doc.setFontSize(12);
    y = TOP_MARGIN;
  };

  const ensureSpace = (linesNeeded: number) => {
    if (y + linesNeeded * LINE_HEIGHT > CONTENT_BOTTOM) newPage();
  };

  if (titlePage?.title || script.title) {
    doc.setFontSize(14);
    const title = (titlePage?.title || script.title || 'Untitled').toUpperCase();
    doc.text(title, 4.25, 4.5, { align: 'center' });
    doc.setFontSize(12);
    doc.text(titlePage?.credit || 'Written by', 4.25, 5, { align: 'center' });
    if (titlePage?.author) doc.text(titlePage.author, 4.25, 5.3, { align: 'center' });
    if (titlePage?.draftDate) doc.text(titlePage.draftDate, 4.25, 10, { align: 'center' });
    doc.addPage();
    doc.setFontSize(10);
    doc.text('1.', 7.5, 0.6, { align: 'right' });
    doc.setFontSize(12);
  } else {
    doc.setFontSize(10);
    doc.text('1.', 7.5, 0.6, { align: 'right' });
    doc.setFontSize(12);
  }

  let currentSpeaker: string | null = null;
  // A locked script prints its scene numbers in both margins, the way a production draft does (`scene-numbers.ts`);
  // a draft still being written prints none, as before.
  const numbers = numbersLocked(result.lines) ? sceneNumbers(result.lines) : null;

  for (const [index, line] of result.lines.entries()) {
    const type = line.type === 'empty' ? 'empty' : line.type;
    if (type === 'empty') {
      y += LINE_HEIGHT;
      continue;
    }
    if (type === 'slug') currentSpeaker = null;
    if (type === 'character') currentSpeaker = line.text.trim().toUpperCase();

    const x = ELEMENT_LEFT[type] ?? LEFT_MARGIN;
    const width = ELEMENT_WIDTH[type] ?? 6;

    let text = type === 'slug' ? withoutNumber(line.text) : line.text;
    if (type === 'slug' || type === 'character' || type === 'transition') text = text.toUpperCase();

    const wrapped: string[] = doc.splitTextToSize(text, width) as string[];

    if (type === 'slug') { ensureSpace(2); y += LINE_HEIGHT; }
    if (type === 'character') { ensureSpace(wrapped.length + 1); y += LINE_HEIGHT; }

    if ((type === 'dialogue' || type === 'parenthetical') && y + wrapped.length * LINE_HEIGHT > CONTENT_BOTTOM && currentSpeaker) {
      doc.text('(MORE)', ELEMENT_LEFT.dialogue, y, { align: 'left' });
      newPage();
      doc.text(`${currentSpeaker} (CONT'D)`, ELEMENT_LEFT.character, y);
      y += LINE_HEIGHT * 1.5;
    } else {
      ensureSpace(wrapped.length);
    }
    const number = type === 'slug' ? numbers?.get(index) : undefined;
    if (number) {
      doc.text(number, LEFT_MARGIN - 0.25, y, { align: 'right' });
      doc.text(number, 7.6, y);
    }
    for (const wl of wrapped) {
      doc.text(wl, x, y);
      y += LINE_HEIGHT;
    }

    if (type === 'slug' || type === 'dialogue' || type === 'transition') y += LINE_HEIGHT * 0.5;
  }

  doc.save(`${script.title.replace(/[^a-z0-9]/gi, '_')}.pdf`);
}
