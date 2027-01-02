import { pageHeaderText } from './titlepage';
import { fontStyleOf, parseStyles } from './element-styles';
import { numbersLocked, sceneNumbers, withoutNumber } from './scene-numbers';
import { StoredScript } from './storage';
import { parseScript } from './parser';
import { stripPrivate } from './private-text';
import { serializeFountain } from './fountain-export';
import { readingFormat } from './reading-format';
import { paginate, PAGE } from './paginate';
import { changedLineMarks, lockedPageLabels, pageSlots, referenceSnapshot } from './locked-pages';

/** The export choices a script's format offers: Final Draft (.fdx) has no elements for podcast, copy, video, prose, game or outline scripts.
 *  A video script also offers its publish package; an article offers the publish-ready Markdown and HTML files;
 *  a game script offers its build sheet (BACKLOG 3.51). Fountain is a screenplay notation, so none of them offer it. */
export function exportChoicesFor(format: string | null | undefined): string[] {
  const f = readingFormat(format);
  if (f === 'screenplay') return ['fountain', 'fdx', 'pdf', 'rtf', 'webpage', 'epub', 'txt', 'srt', 'vtt'];
  if (f === 'video-script') return ['pdf', 'publish', 'txt'];
  if (f === 'prose') return ['pdf', 'md', 'html', 'txt'];
  if (f === 'game-script') return ['pdf', 'build', 'txt'];
  // Lyrics are not Fountain: a lyric sheet prints and saves as text.
  if (f === 'lyrics') return ['pdf', 'txt'];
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
    case 'epub': return 'E-book (.epub)';
    case 'srt': return 'Subtitles, estimated times (.srt)';
    case 'vtt': return 'Subtitles, estimated times (.vtt)';
    case 'publish': return 'Publish package (.md)';
    case 'build': return 'Build sheet (.md)';
    case 'md': return 'Markdown (.md)';
    case 'html': return 'HTML article (.html)';
    default: return choice.toUpperCase();
  }
}

/** A download's file name from a title: letters, marks and digits of any language stay, the rest become "_". */
export function fileBase(title: string): string {
  const base = title.replace(/[^\p{L}\p{M}\p{N}]/gu, '_');
  return /[\p{L}\p{N}]/u.test(base) ? base : 'script';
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
  a.download = `${fileBase(script.title)}.${format}`;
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
  a.download = `${fileBase(script.title)}.fdx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** jsPDF is large and only needed here, so it loads when a PDF is asked for. */
export async function exportScriptAsPdf(script: StoredScript, titlePage?: { title?: string; credit?: string; author?: string; draftDate?: string; header?: string; styles?: string }): Promise<void> {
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

  // The layout is `paginate` (lib/scriptos/paginate.ts); this draws what it says.
  const numbers = numbersLocked(result.lines) ? sceneNumbers(result.lines) : null;
  const pages = paginate(result.lines.map((l) => ({ type: l.type, text: l.text })), {
    wrap: (text, width) => doc.splitTextToSize(text, width) as string[],
    numbers,
    strip: withoutNumber,
  });
  // A locked script keeps its page numbers: the latest locked draft's pages are the reference.
  // Lines changed since the locked draft get an asterisk in the right margin, as a revised page does on paper.
  let changed = new Set<number>();
  let slots = pages.map((_, n) => ({ label: String(n + 1), page: n as number | null }));
  if (numbers && script.id) {
    try {
      // The database copy first, so a lock made on another device counts; the browser cache is the offline fallback.
      const { getRevisions, fetchRevisionsDB } = await import('./revisions');
      let revs = await fetchRevisionsDB(script.id);
      if (!revs.length) revs = await getRevisions(script.id);
      const snap = referenceSnapshot(revs, []);
      if (snap) {
        const toLines = (t: string) => parseScript(stripPrivate(t)).lines.map((l) => ({ type: l.type, text: l.text }));
        const { labels, omitted } = lockedPageLabels(
          result.lines.map((l) => ({ type: l.type, text: l.text })),
          toLines(snap),
          { wrap: (text, width) => doc.splitTextToSize(text, width) as string[], numbers, strip: withoutNumber },
        );
        slots = pageSlots(labels, omitted);
        changed = changedLineMarks(result.lines.map((l) => ({ type: l.type, text: l.text })), toLines(snap));
      }
    } catch { /* no locked draft to follow: plain numbering */ }
  }

  if (titlePage?.title || script.title) {
    doc.setFontSize(14);
    const title = (titlePage?.title || script.title).toUpperCase();
    doc.text(title, 4.25, 4.5, { align: 'center' });
    doc.setFontSize(12);
    doc.text(titlePage?.credit || 'Written by', 4.25, 5, { align: 'center' });
    if (titlePage?.author) doc.text(titlePage.author, 4.25, 5.3, { align: 'center' });
    if (titlePage?.draftDate) doc.text(titlePage.draftDate, 4.25, 10, { align: 'center' });
    doc.addPage();
  }

  // An optional running header (the Title Page's own line, none by default), drawn small at the top left like the page number.
  const header = pageHeaderText({ header: titlePage?.header ?? '', title: titlePage?.title ?? '', author: titlePage?.author ?? '', draftDate: titlePage?.draftDate ?? '' }, script.title);
  const styles = parseStyles(titlePage?.styles);
  slots.forEach((slot, n) => {
    if (n > 0) doc.addPage();
    doc.setFontSize(10);
    doc.text(`${slot.label}.`, 7.5, 0.6, { align: 'right' });
    if (header) doc.text(header, PAGE.left, 0.6);
    doc.setFontSize(12);
    doc.setFont('courier', 'normal');
    if (slot.page === null) {
      doc.text('OMITTED', 4.25, 5.5, { align: 'center' });
      return;
    }
    for (const op of pages[slot.page].ops) {
      doc.setFont('courier', fontStyleOf(styles, op.type));
      if (op.center) doc.text(op.text, op.x, op.y, { align: 'center' }); else doc.text(op.text, op.x, op.y);
      if (op.line !== null && changed.has(op.line)) doc.text('*', PAGE.left + 6.5, op.y);
      if (op.sceneNumber) {
        doc.text(op.sceneNumber, PAGE.left - 0.25, op.y, { align: 'right' });
        doc.text(op.sceneNumber, 7.6, op.y);
      }
    }
  });

  doc.save(`${fileBase(script.title)}.pdf`);
}
