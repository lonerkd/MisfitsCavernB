// The lined script on the pages the crew holds (BACKLOG 3.51, slice 19): the scene's lines through the same pagination the PDF
// uses, with each take's bar laid onto those pages. One place for both the screen (`PagedLinedScript`) and its print
// (`linedPagesDoc`), so what prints is exactly what the supervisor sees.
import { paginate, type Page } from '@/lib/scriptos/paginate';
import { pagedSpans, type PagedSpan, type ScriptTake } from './lined-script';
import type { LiningLine } from '@/lib/film/lining-lines';

/** Words kept whole, ten characters to the inch (the typeface the pages are set in). */
export function wrapMono(text: string, width: number): string[] {
  const max = Math.max(1, Math.floor(width * 10));
  const out: string[] = [];
  let cur = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(word.slice(0, max)); word = word.slice(max); }
    if (cur && cur.length + 1 + word.length > max) { out.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur || !out.length) out.push(cur);
  return out;
}

/** The scene's pages and each take's pieces on them. */
export function linedPages(lines: LiningLine[], takes: ScriptTake[]): { pages: Page[]; spans: PagedSpan[] } {
  const pages = paginate(lines, { wrap: wrapMono });
  return { pages, spans: pagedSpans(pages, takes, lines.length) };
}

/** The piece of a take's bar on this page's row, with its arrow ('↑' carries on from the page before, '↓' to the next, '↕' both,
 * when the take covers this one row of a page it runs through). */
export function barAt(spans: readonly PagedSpan[], takeId: string, page: number, row: number): { piece: PagedSpan; arrow: '' | '↑' | '↓' | '↕' } | null {
  const piece = spans.find((p) => p.take_id === takeId && p.page === page && row >= p.fromRow && row <= p.toRow);
  if (!piece) return null;
  const up = row === piece.fromRow && piece.continuesBefore;
  const down = row === piece.toRow && piece.continuesAfter;
  return { piece, arrow: up && down ? '↕' : up ? '↑' : down ? '↓' : '' };
}
