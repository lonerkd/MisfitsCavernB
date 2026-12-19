import { describe, expect, it } from 'vitest';
import { boardPrintHtml } from './boards-print';
import type { MoodBoardItem } from './api';
import { toSlides } from './board-slides';

const item = (o: Partial<MoodBoardItem>): MoodBoardItem => ({ id: 'i', board_id: 'b', project_id: 'p', media_id: null, note: null, entity_id: null, person_id: null, group_id: null, x: 5, y: 5, w: 24, z: 0, created_by: null, created_at: '', updated_at: '', ...o });

describe('boardPrintHtml', () => {
  it('escapes names, notes and titles', () => {
    const html = boardPrintHtml({ name: '<script>x</script>' }, [item({ note: '"><img src=x onerror=alert(1)>' })], { titleOf: () => '', srcOf: () => null });
    expect(html).not.toContain('<script>x');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });
  it('only loads http(s) sources, and shows the title when an image has none', () => {
    const bad = boardPrintHtml({ name: 'B' }, [item({ id: 'a', media_id: 'm' })], { titleOf: () => 'A still', srcOf: () => 'javascript:alert(1)' });
    expect(bad).not.toContain('javascript:');
    expect(bad).toContain('A still');
    const good = boardPrintHtml({ name: 'B' }, [item({ media_id: 'm' })], { titleOf: () => 'T', srcOf: () => 'https://x.test/a.png' });
    expect(good).toContain('src="https://x.test/a.png"');
  });
  it('places cards by percentage, back to front, and keeps only real hex swatches', () => {
    const html = boardPrintHtml({ name: 'B' }, [item({ id: 'a', note: 'front', z: 2, x: 10, y: 20, w: 30 }), item({ id: 'b', note: 'back', z: 1 })], { titleOf: () => '', srcOf: () => null, palette: ['#aabbcc', 'red;x'] });
    expect(html.indexOf('back')).toBeLessThan(html.indexOf('front'));
    expect(html).toContain('left:10%;top:20%;width:30%');
    expect(html).toContain('background:#aabbcc');
    expect(html).not.toContain('red;x');
  });
  it('fits the board on one A4 landscape page: 16:10, never wider than 250mm (so never taller than the page)', () => {
    const html = boardPrintHtml({ name: 'B' }, [item({ note: 'n' })], { titleOf: () => '', srcOf: () => null });
    expect(html).toContain('@page{size:A4 landscape;margin:12mm}');
    expect(html).toContain('.board{position:relative;width:min(100%,250mm);aspect-ratio:16/10;');
    expect(html).toContain('break-inside:avoid');
  });
});

describe('pins on a printed board and in the slideshow', () => {
  it('marks each pinned card and lists the pins under the board, escaped', () => {
    const html = boardPrintHtml({ name: 'B' }, [item({ id: 'a', media_id: 'm' }), item({ id: 'b', note: 'plain' })], {
      titleOf: () => 'A still', srcOf: () => 'https://x.test/a.png',
      pinsOf: (i) => (i.id === 'a' ? [{ n: 1, x: 40, y: 250, text: '<b>this lamp</b>' }] : []),
    });
    expect(html).toContain('left:40%;top:100%">1.1</span>');
    expect(html).toContain('1. A still');
    expect(html).toContain('&lt;b&gt;this lamp');
  });
  it('carries a card’s pins onto its slide', () => {
    const [slide] = toSlides([{ id: 'a', x: 0, y: 0, note: 'n', media: null, src: null, pins: [{ n: 1, text: 'look' }] }]);
    expect(slide.pins).toEqual([{ n: 1, text: 'look' }]);
  });
});

describe('where a pin prints', () => {
  const html = boardPrintHtml({ name: 'B' }, [item({ id: 'a', media_id: 'm' })], { titleOf: () => 'A still', srcOf: () => 'https://x.test/a.png', pinsOf: () => [{ n: 1, x: 90, y: 95, text: 'here' }] });
  it('lays the card out as the board does: a 4:3 cover crop over a one-line caption', () => {
    expect(html).toContain('.pic{width:100%;aspect-ratio:4/3;overflow:hidden');
    expect(html).toContain('object-fit:cover');
    expect(html).toContain('.card{position:absolute');
    expect(html).toContain('padding:3px;box-sizing:border-box;line-height:1.5');
    expect(html).toContain('white-space:nowrap');
  });
  it('places the mark against the whole card, after the caption, not inside the picture', () => {
    expect(html).toContain('<div class="cap">A still</div><span class="pin" style="left:90%;top:95%">1.1</span></div>');
    expect(html).not.toContain('.pic{position:relative}');
  });
});
