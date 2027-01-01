// The screenplay's pages, laid out without drawing anything: which line falls on which page, and where. The PDF writer draws what this
// says, and the page lock (locked page numbers, A/B pages) works from the same layout, so the page a line is on is one fact.
// Pure: the text measurer is passed in (jsPDF's in the writer, a character count in tests).

export interface PageLine { type: string; text: string }

/** A line of text to draw on a page: `x` and `y` in inches, from the page's top-left. */
export interface DrawOp {
  text: string;
  x: number;
  y: number;
  /** The index in the script's lines this text belongs to (null for the (MORE) and (CONT'D) the layout adds). */
  line: number | null;
  /** The scene number printed in both margins, on a scene heading's first line. */
  sceneNumber?: string;
  /** The element type of the line this text belongs to (absent on the layout's own (MORE) and (CONT'D)). */
  type?: string;
  /** Drawn centred on `x` (an act title) instead of starting at it. */
  center?: boolean;
}

export interface Page { ops: DrawOp[] }

export const PAGE = {
  height: 11,
  top: 1,
  bottom: 1,
  left: 1.5,
  lineHeight: (12 / 72) * 1.2,
};
const CONTENT_BOTTOM = PAGE.height - PAGE.bottom;

export const ELEMENT_LEFT: Record<string, number> = {
  slug: PAGE.left, action: PAGE.left, character: PAGE.left + 2.2, dialogue: PAGE.left + 1.0, parenthetical: PAGE.left + 1.6, transition: 5.5, note: PAGE.left,
};
export const ELEMENT_WIDTH: Record<string, number> = {
  slug: 6, action: 6, character: 3, dialogue: 3.5, parenthetical: 2.5, transition: 2, note: 6,
};

export interface PaginateOptions {
  /** Splits text into lines that fit `width` inches. */
  wrap: (text: string, width: number) => string[];
  /** Each scene heading's number by line index (a locked script), already without its marker; headings are drawn without it. */
  numbers?: Map<number, string> | null;
  /** Drawn text of a heading without its number marker. */
  strip?: (text: string) => string;
}

/** The pages of a screenplay's lines, in the order and with the breaks the PDF has always had (a heading keeps two lines with it, a cue keeps its first line, dialogue breaks with (MORE) and (CONT'D)). */
export function paginate(lines: PageLine[], opts: PaginateOptions): Page[] {
  const { wrap, numbers = null, strip = (t) => t } = opts;
  const pages: Page[] = [{ ops: [] }];
  let y = PAGE.top;
  const here = () => pages[pages.length - 1];
  const newPage = () => { pages.push({ ops: [] }); y = PAGE.top; };
  const ensureSpace = (n: number) => { if (y + n * PAGE.lineHeight > CONTENT_BOTTOM) newPage(); };

  let speaker: string | null = null;
  for (const [index, line] of lines.entries()) {
    const type = line.type;
    if (type === 'empty') { y += PAGE.lineHeight; continue; }
    // Outline lines are not script: a synopsis is never printed, a deeper section neither, and a top-level section ("# ACT ONE") is
    // an act break, a new page with its title centred (the Fountain rule; the markers are not typed on the page).
    if (type === 'synopsis') continue;
    if (type === 'section') {
      const level = /^\s*(#+)/.exec(line.text)?.[1].length ?? 0;
      const title = line.text.replace(/^\s*#+\s*/, '').trim().toUpperCase();
      if (level === 1 && title) {
        if (here().ops.length) newPage();
        here().ops.push({ text: title, x: 4.25, y, line: index, center: true });
        y += PAGE.lineHeight * 2;
      }
      continue;
    }
    if (type === 'slug') speaker = null;
    if (type === 'character') speaker = line.text.trim().toUpperCase();

    const x = ELEMENT_LEFT[type] ?? PAGE.left;
    const width = ELEMENT_WIDTH[type] ?? 6;
    let text = type === 'slug' ? strip(line.text) : line.text;
    if (type === 'slug' || type === 'character' || type === 'transition') text = text.toUpperCase();
    const wrapped = wrap(text, width);

    if (type === 'slug') { ensureSpace(2); y += PAGE.lineHeight; }
    if (type === 'character') { ensureSpace(wrapped.length + 1); y += PAGE.lineHeight; }

    if ((type === 'dialogue' || type === 'parenthetical') && y + wrapped.length * PAGE.lineHeight > CONTENT_BOTTOM && speaker) {
      here().ops.push({ text: '(MORE)', x: ELEMENT_LEFT.dialogue, y, line: null });
      newPage();
      here().ops.push({ text: `${speaker} (CONT'D)`, x: ELEMENT_LEFT.character, y, line: null });
      y += PAGE.lineHeight * 1.5;
    } else {
      ensureSpace(wrapped.length);
    }
    const sceneNumber = type === 'slug' ? numbers?.get(index) : undefined;
    wrapped.forEach((wl, k) => {
      here().ops.push({ text: wl, x, y, line: index, type, ...(k === 0 && sceneNumber ? { sceneNumber } : {}) });
      y += PAGE.lineHeight;
    });
    if (type === 'slug' || type === 'dialogue' || type === 'transition') y += PAGE.lineHeight * 0.5;
  }
  return pages;
}

/** The page (0-based) each script line is first drawn on. Blank lines take the page the line before them is on. */
export function pageOfLines(pages: Page[], lineCount: number): number[] {
  const out: number[] = new Array(lineCount).fill(-1);
  pages.forEach((p, n) => { for (const op of p.ops) if (op.line !== null && out[op.line] === -1) out[op.line] = n; });
  let last = 0;
  for (let i = 0; i < lineCount; i++) { if (out[i] === -1) out[i] = last; else last = out[i]; }
  return out;
}
