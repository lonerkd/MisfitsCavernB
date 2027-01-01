// The printed lined script (BACKLOG 3.51, slice 19): the scene on its pages, as the Pages layout shows it, one printed page per
// script page, with a column per take. A covered row shows the take's bar ("|" on camera, ":" off camera), an arrow where the bar
// carries on across a page break. Built on the print kit; pure: the view hands over the scene's lines and takes.
import type { PrintBlock, PrintDoc } from '@/lib/print/kit';
import type { LiningLine } from '@/lib/film/lining-lines';
import { takeSpan, type ScriptTake } from './lined-script';
import { barAt, linedPages } from './lined-pages';

export interface LinedPagesPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  /** The scene as the crew names it ("12A · INT. KITCHEN - NIGHT"). */
  scene: string;
  lines: LiningLine[];
  takes: ScriptTake[];
  /** A take's planned shot, when it has one ("4B"). */
  shotOf?: (take: ScriptTake) => string | null;
  generated: string;
}

/** The page's left indent as spaces that survive HTML (the script's own layout, one space to a tenth of an inch from the margin).
 * A centred line (an act title) is centred on its x, as the page draws it. */
const indent = (op: { x: number; text: string; center?: boolean }) =>
  '\u00a0'.repeat(Math.max(0, Math.round((op.x - 1.5) * 10 - (op.center ? op.text.length / 2 : 0))));

export function linedPagesDoc(i: LinedPagesPrintInput): PrintDoc {
  const lined = i.takes.filter((t) => takeSpan(t, i.lines.length));
  const { pages, spans } = linedPages(i.lines, lined);
  const col = (t: ScriptTake) => `t${t.id}`;
  const blocks: PrintBlock[] = [];
  if (lined.length) {
    blocks.push({
      type: 'list',
      items: lined.map((t) => {
        const span = takeSpan(t, i.lines.length)!;
        const shot = i.shotOf?.(t);
        return `Take ${t.take}${shot ? `, shot ${shot}` : ''}${t.circle ? ', circled' : ''}: lines ${span.from === span.to ? span.from : `${span.from} to ${span.to}`}${t.off_camera ? ', off camera' : ''}`;
      }),
    });
  } else {
    blocks.push({ type: 'note', text: 'No take has its lines logged yet, so the pages carry no bars.' });
  }
  pages.forEach((page, pi) => {
    if (pi > 0) blocks.push({ type: 'pageBreak' });
    blocks.push({
      type: 'table',
      title: `Page ${pi + 1} of ${pages.length}`,
      columns: [
        ...lined.map((t) => { const shot = i.shotOf?.(t); return { key: col(t), label: `${shot ? `${shot}-` : ''}${t.take}${t.circle ? ' ●' : ''}`, align: 'center' as const, width: '5%' }; }),
        { key: 'text', label: 'Script' },
      ],
      rows: page.ops.map((op, row) => {
        const cells: Record<string, string> = { text: `${indent(op)}${op.text}` };
        for (const t of lined) {
          const bar = barAt(spans, t.id, pi, row);
          cells[col(t)] = bar ? (bar.arrow || (bar.piece.off_camera ? ':' : '|')) : '';
        }
        return cells;
      }),
      empty: 'This page is blank.',
    });
  });
  const circled = lined.filter((t) => t.circle).length;
  return {
    title: 'Lined script',
    kind: i.project,
    subtitle: `Scene ${i.scene}`,
    accent: i.accent, logo: i.logo,
    meta: [['Pages', pages.length], ['Takes lined', lined.length], ['Circled', circled || null]],
    blocks,
    footer: i.project,
    generated: i.generated,
  };
}
