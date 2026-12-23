import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The open deck on a phone, from the owner's landscape shot of Dec 3, 2026: Capture sat in the main
// row's wrap flow and took a centred line of its own under the controls ("capture alone caused
// this"), a sideways swipe on the top strip scrolled the page up and down instead of the strip, and
// the dots riding the strip's buttons were cut by the card's top edge. These pins keep the three
// layout fixes in place; the deck's actions and the Caps layer are not layout and live elsewhere.
const css = readFileSync(join(process.cwd(), 'components', 'island', 'island.module.css'), 'utf8');

describe('the open deck composes on a phone', () => {
  it('Capture leaves the wrap flow and docks at the open deck’s bottom-right corner', () => {
    expect(css).toContain(".dock[data-compact='true'] .island[data-deck='true'] .captureBtn { position: absolute; right: 12px;");
    expect(css).toContain(".dock[data-compact='true'] .island[data-deck='true'] .main { padding-right: 68px; }");
  });

  it('collapsed, Capture still sits in the row — its base rule is not the absolute one', () => {
    expect(css).toContain('position: relative; flex: none; width: calc(48px * var(--island-scale)); height: calc(48px * var(--island-scale)); margin-left: 6px;');
  });

  it('a sideways swipe on the strip pans the strip, on the compact surface and the sideways phone', () => {
    expect(css).toContain(".dock[data-compact='true'] .nav { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; touch-action: pan-x; scroll-padding-inline: 16px; }");
    const landscape = css.slice(css.indexOf('@media (pointer: coarse) and (max-height: 500px)'));
    expect(landscape).toContain('.dock .nav { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; touch-action: pan-x; }');
  });

  it('the open deck gives the strip headroom, so the dots on its buttons clear the card’s top edge', () => {
    expect(css).toContain(".island[data-deck='true'] .nav { padding-top: calc(16px * var(--island-scale)); }");
    // The resting bar keeps the slim padding — the headroom belongs to the open deck only.
    expect(css).toContain('gap: 2px; padding: calc(7px * var(--island-scale)) 16px;');
  });
});
