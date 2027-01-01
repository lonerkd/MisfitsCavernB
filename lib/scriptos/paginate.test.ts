import { describe, expect, it } from 'vitest';
import { paginate, pageOfLines, PAGE, type PageLine } from './paginate';

// 10 characters per inch of width, so wrapping is easy to reason about.
const wrap = (t: string, w: number): string[] => {
  const n = Math.max(1, Math.floor(w * 10));
  const out: string[] = [];
  for (let i = 0; i < Math.max(t.length, 1); i += n) out.push(t.slice(i, i + n));
  return out;
};

const lines = (n: number): PageLine[] =>
  Array.from({ length: n }, (_, i) => ({ type: 'action', text: `line ${i}` }));

describe('paginate', () => {
  it('puts a short script on one page', () => {
    const pages = paginate(lines(5), { wrap });
    expect(pages).toHaveLength(1);
    expect(pages[0].ops).toHaveLength(5);
  });

  it('breaks to a new page when the lines run out of room', () => {
    const pages = paginate(lines(120), { wrap });
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) {
      for (const op of p.ops) expect(op.y).toBeLessThanOrEqual(PAGE.height - PAGE.bottom + 0.01);
    }
  });

  it('keeps a scene heading with at least two lines after it', () => {
    const body = lines(52);
    const pages = paginate([...body, { type: 'slug', text: 'INT. ROOM - DAY' }, { type: 'action', text: 'x' }], { wrap });
    const lastPage = pages[pages.length - 1];
    expect(lastPage.ops.some((o) => o.text.startsWith('INT. ROOM'))).toBe(true);
    expect(lastPage.ops.length).toBeGreaterThanOrEqual(2);
  });

  it('attaches a scene number to the heading only', () => {
    const pages = paginate(
      [
        { type: 'slug', text: 'INT. A - DAY' },
        { type: 'action', text: 'hi' },
      ],
      { wrap, numbers: new Map([[0, '12A']]) },
    );
    const ops = pages[0].ops;
    expect(ops[0].sceneNumber).toBe('12A');
    expect(ops.find((o) => o.text === 'hi')?.sceneNumber).toBeUndefined();
  });

  it('maps a line index to its page', () => {
    const ls = lines(120);
    const pages = paginate(ls, { wrap });
    expect(pageOfLines(pages, ls.length)[0]).toBe(0);
    expect(pageOfLines(pages, ls.length)[ls.length - 1]).toBe(pages.length - 1);
  });
});

describe('outline lines in the pages', () => {
  const script: PageLine[] = [
    { type: 'section', text: '# Act One' }, { type: 'empty', text: '' }, { type: 'synopsis', text: '= Maya arrives' }, { type: 'empty', text: '' },
    { type: 'slug', text: 'INT. ROOM - DAY' }, { type: 'action', text: 'Text.' }, { type: 'empty', text: '' },
    { type: 'section', text: '## A subsection' }, { type: 'section', text: '# ACT TWO' }, { type: 'slug', text: 'EXT. YARD - DAY' },
  ];
  it('prints an act as a centred title that starts a page, without markers, synopses or subsections', () => {
    const pages = paginate(script, { wrap });
    expect(pages).toHaveLength(2);
    expect(pages[0].ops[0]).toMatchObject({ text: 'ACT ONE', center: true, line: 0 });
    expect(pages[1].ops[0]).toMatchObject({ text: 'ACT TWO', center: true });
    const text = pages.flatMap((p) => p.ops.map((o) => o.text)).join('|');
    expect(text).not.toMatch(/#|Maya arrives|subsection/);
  });
  it('does not break before the first act', () => {
    expect(paginate(script, { wrap })[0].ops[0].y).toBe(PAGE.top);
  });
});

describe('paginate carries the element type', () => {
  it('tags each drawn line with its type', () => {
    const pages = paginate([{ type: 'slug', text: 'INT. ROOM - DAY' }, { type: 'character', text: 'MAYA' }, { type: 'dialogue', text: 'Hi.' }], { wrap });
    expect(pages[0].ops.map((o) => o.type)).toEqual(['slug', 'character', 'dialogue']);
  });
});
