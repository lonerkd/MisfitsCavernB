import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// A swipe must land on content, never on empty space (owner's phone shots, 2026-12-03).
// On a phone the projects board pages sideways by phase — and every phase was a page, empty
// ones included, over a drop area 60vh tall: the swipe walked through screens of nothing and
// settled on one, instead of on the last project. The Lounge's list had the same shape: its
// scrollers let a sideways drag pull the panel into the space beside it. These pins hold the
// bounds: the wiring in the page, and the phone rules in the stylesheet.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const page = read('app/(suite)/projects/page.tsx');
const css = read('app/globals.css');

describe('the projects board is bounded on a phone', () => {
  it('marks a phase column that holds nothing, and the board when anything is shown', () => {
    expect(page).toContain('data-empty={projects.length === 0 || undefined}');
    expect(page).toContain('data-has-shown={shown.length > 0 || undefined}');
    expect(page).toContain('className="mc-board-drop"');
  });

  it('pages only through the phases that hold projects, so the last page ends at the last project', () => {
    expect(css).toMatch(/\.mc-board\[data-has-shown\] \.mc-board-col\[data-empty\] \{ display: none; \}/);
  });

  it('a column on a phone is exactly its cards — no empty drop area trailing below the last one', () => {
    expect(css).toMatch(/\.mc-board-drop \{ min-height: 0 !important; \}/);
  });

  it('a swipe at the end of the board stops there instead of dragging against the page', () => {
    expect(css).toMatch(/\.mc-board \{[^}]*overscroll-behavior-x: contain;/);
  });

  it('keeps the one-phase-a-screen pager the owner swipes through', () => {
    expect(css).toMatch(/\.mc-board \{[^}]*scroll-snap-type: x mandatory;/);
    expect(css).toMatch(/\.mc-board-col \{[^}]*scroll-snap-align: start; \}/);
  });
});

describe('the Lounge panel is bounded the same way', () => {
  it('the phone list pane scrolls down only, and its scroll ends stop there', () => {
    expect(css).toMatch(/\.mc-lounge-body\[data-pane='list'\] \{[^}]*overflow-x: hidden; overscroll-behavior: contain; \}/);
  });

  it('the rail, crew and conversation scrollers never scroll sideways', () => {
    expect(css).toMatch(/\.mc-lounge-rail-scroll, \.mc-lounge-crew, \.mc-lounge-thread \{ overflow-x: hidden; overscroll-behavior: contain; \}/);
  });
});
