// A printable page of one board (the browser's Print > Save as PDF): the cards where they sit, images as images.

import type { MoodBoard, MoodBoardItem } from './api';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** A src the page may load: https links and the app's own signed URLs only. */
const safeSrc = (url: string | null | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);

export function boardPrintHtml(board: Pick<MoodBoard, 'name'>, items: readonly MoodBoardItem[], opts: { titleOf: (i: MoodBoardItem) => string; srcOf: (i: MoodBoardItem) => string | null; palette?: string[]; pinsOf?: (i: MoodBoardItem) => Array<{ n: number; x: number; y: number; text: string }> }): string {
  const pinsOf = opts.pinsOf ?? (() => []);
  const pinned: string[] = [];
  const at = (v: number) => Math.min(100, Math.max(0, Number(v) || 0));
  const cards = [...items].sort((a, b) => a.z - b.z).map((i) => {
    const pins = pinsOf(i);
    // Each card's pins are numbered from 1, as on screen, so the list under the board names the card too.
    const card = pins.length ? pinned.length + 1 : 0;
    const marks = pins.map((pin) => `<span class="pin" style="left:${at(pin.x)}%;top:${at(pin.y)}%">${card}.${pin.n}</span>`).join('');
    if (card) {
      const name = i.note ? i.note.split('\n')[0].slice(0, 60) : opts.titleOf(i);
      pinned.push(`<section><h2>${card}. ${esc(name)}</h2><ul>${pins.map((pin) => `<li><b>${card}.${pin.n}</b> ${esc(pin.text)}</li>`).join('')}</ul></section>`);
    }
    const src = i.media_id ? safeSrc(opts.srcOf(i)) : null;
    // A card is laid out as on the board: a note's text, or a 4:3 visual (an image cropped to cover it) over a one-line caption.
    // A pin's x and y are percentages of that whole card, so the marks are placed against the card and not the picture.
    const body = i.note
      ? `<div class="note">${esc(i.note).replace(/\n/g, '<br>')}</div>`
      : src
        ? `<div class="pic"><img src="${esc(src)}" alt="${esc(opts.titleOf(i))}"></div><div class="cap">${esc(opts.titleOf(i))}</div>`
        : i.media_id
          ? `<div class="pic"></div><div class="cap">${esc(opts.titleOf(i))}</div>`
          : `<div class="note">${esc(opts.titleOf(i))}</div>`;
    return `<div class="card" style="left:${i.x}%;top:${i.y}%;width:${i.w}%">${body}${marks}</div>`;
  }).join('');
  const swatches = (opts.palette ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => `<span class="sw" style="background:${c}"></span>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(board.name)}</title><style>
@page{size:A4 landscape;margin:12mm}
body{margin:0;font-family:system-ui,sans-serif;color:#111}
h1{font-size:18px;margin:0 0 8px}
.sw{display:inline-block;width:18px;height:18px;border-radius:4px;margin-right:4px;border:1px solid #ccc}
/* 16:10, capped at 250mm wide: on A4 landscape (273mm x 186mm of printable area, under the title) that is 156mm tall, so the board
   and its title always fit one page. Cards are placed in percentages of the box, so they keep their places at any size. */
.board{position:relative;width:min(100%,250mm);aspect-ratio:16/10;border:1px solid #bbb;border-radius:6px;margin-top:8px;overflow:hidden;break-inside:avoid}
.card{position:absolute;background:#fff;border:1px solid #ccc;border-radius:4px;padding:3px;box-sizing:border-box;line-height:1.5}
.pic{width:100%;aspect-ratio:4/3;overflow:hidden;border-radius:3px;background:#eee}
.pic img{width:100%;height:100%;object-fit:cover;display:block}
.pin{position:absolute;transform:translate(-50%,-50%);background:#111;color:#fff;border:1px solid #fff;border-radius:8px;font-size:8px;line-height:1.4;padding:0 4px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pins{margin-top:10px;font-size:11px}.pins h2{font-size:12px;margin:8px 0 2px}.pins ul{list-style:none;margin:0;padding:0}.pins section{break-inside:avoid}
.cap{font-size:11px;color:#555;padding:3px 2px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{font-size:13px;padding:6px;white-space:normal;overflow-wrap:anywhere}
</style></head><body><h1>${esc(board.name)}</h1><div>${swatches}</div><div class="board">${cards}</div>${pinned.length ? `<div class="pins">${pinned.join('')}</div>` : ''}</body></html>`;
}
