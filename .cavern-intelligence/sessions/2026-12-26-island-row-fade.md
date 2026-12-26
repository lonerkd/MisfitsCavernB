# 2026-12-26: the opened island's app row shows that it goes on (3.89)

On a phone the opened deck's app row is wider than the screen. It already scrolled sideways (overflow-x auto, scrollbar hidden) but nothing said so: the icons after Library just stopped at the edge. The row now wears the house edge fade (`useEdgeFades` and `.mc-edge-fade`, as the Studio tab list does): the side that still hides apps dissolves, and the fade moves once the row is scrolled. On a desk where the row fits, nothing changes. One ledger line removed (the phone sweep's opened-island line).

`e2e/island-compact-dock.spec.ts` opens the deck at 390, checks the right edge fades, scrolls to the end and checks the fade moves left. `components/island/deck-remainder.test.ts` follows the row's new class.

**Verified:** see the PR's Verified line.
