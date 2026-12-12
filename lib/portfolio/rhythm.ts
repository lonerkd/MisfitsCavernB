// The showcase's editorial rhythm (BACKLOG 3.58, D2): which size each piece
// takes, in a deliberate pattern instead of every card the same size.
//
// The desktop grid has six columns, so it can hold a row of three (`third`,
// two columns each), a row of two larger cards (`half`, three columns each), a
// full-width piece (`wide`), and a tall piece that stands beside four thirds
// over two rows (`tall`, on the left or the right). The first piece is the one
// the person put first (pinned or ordered in Manage), so it leads full width.
// After it the pattern cycles: tall left, a pair, tall right, a row of three,
// a wide one. When the pieces left cannot fill the next block, they finish in
// full rows (threes and pairs, a single one goes wide), so the grid never ends
// with a hole.
//
// Phones run two columns: the lead full width, the rest two-up, and an odd one
// out at the end full width rather than half a row with a gap beside it.
//
// Pure, so the page and its test read the same rules.

export type PieceSpan = 'wide' | 'half' | 'third' | 'tall-left' | 'tall-right';

/** Columns the desktop grid has. */
export const DESKTOP_COLUMNS = 6;

const BLOCKS: { kind: 'tall-left' | 'pair' | 'tall-right' | 'three' | 'wide'; size: number }[] = [
  { kind: 'tall-left', size: 5 },
  { kind: 'pair', size: 2 },
  { kind: 'tall-right', size: 5 },
  { kind: 'three', size: 3 },
  { kind: 'wide', size: 1 },
];

function block(kind: (typeof BLOCKS)[number]['kind']): PieceSpan[] {
  switch (kind) {
    case 'tall-left': return ['tall-left', 'third', 'third', 'third', 'third'];
    case 'tall-right': return ['tall-right', 'third', 'third', 'third', 'third'];
    case 'pair': return ['half', 'half'];
    case 'three': return ['third', 'third', 'third'];
    case 'wide': return ['wide'];
  }
}

/** Full rows for the last `n` pieces: threes and pairs, one alone goes wide. */
function finish(n: number): PieceSpan[] {
  if (n === 1) return ['wide'];
  const out: PieceSpan[] = [];
  let left = n;
  while (left > 0) {
    if (left % 3 === 0) { out.push('third', 'third', 'third'); left -= 3; }
    else { out.push('half', 'half'); left -= 2; }
  }
  return out;
}

/**
 * The desktop span of each of `count` pieces, in order. `lead: false` when the first piece already leads
 * elsewhere (the hero shows it), so the grid of the rest starts straight into the cycle.
 */
export function desktopRhythm(count: number, { lead = true }: { lead?: boolean } = {}): PieceSpan[] {
  if (count <= 0) return [];
  if (count === 2) return ['half', 'half'];
  const out: PieceSpan[] = lead ? ['wide'] : [];
  let left = lead ? count - 1 : count;
  let i = 0;
  while (left > 0) {
    const next = BLOCKS[i % BLOCKS.length];
    if (left < next.size) { out.push(...finish(left)); break; }
    out.push(...block(next.kind));
    left -= next.size;
    i++;
  }
  return out;
}

/** The phone span of each of `count` pieces: lead and an odd last one full, the rest two-up. */
export function phoneRhythm(count: number, { lead = true }: { lead?: boolean } = {}): ('full' | 'half')[] {
  if (count <= 0) return [];
  const out: ('full' | 'half')[] = lead ? ['full'] : [];
  const rest = lead ? count - 1 : count;
  for (let i = 0; i < rest; i++) out.push(rest % 2 === 1 && i === rest - 1 ? 'full' : 'half');
  return out;
}

/** The grid placement and shape of a desktop span. */
export function desktopPlacement(span: PieceSpan): { gridColumn: string; gridRow?: string; aspectRatio?: string } {
  switch (span) {
    case 'wide': return { gridColumn: '1 / -1', aspectRatio: '21/9' };
    case 'half': return { gridColumn: 'span 3', aspectRatio: '16/9' };
    case 'third': return { gridColumn: 'span 2', aspectRatio: '16/9' };
    // A tall piece has no ratio of its own: it fills the two rows its four neighbours set.
    case 'tall-left': return { gridColumn: '1 / span 2', gridRow: 'span 2' };
    case 'tall-right': return { gridColumn: '5 / span 2', gridRow: 'span 2' };
  }
}

/** Grid cells (column units × rows) a desktop span covers, for checking the rhythm leaves no hole. */
export function cellsOf(span: PieceSpan): number {
  switch (span) {
    case 'wide': return DESKTOP_COLUMNS;
    case 'half': return 3;
    case 'third': return 2;
    case 'tall-left':
    case 'tall-right': return 4;
  }
}
