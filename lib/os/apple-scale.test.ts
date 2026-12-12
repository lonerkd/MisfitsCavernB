import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { census, FORM_FACTORS, workspace } from '../../scripts/apple-scale-census.mjs';

// The Apple scale audit (Run C, ISLAND-SWITCHING §8): geometry is read, never
// assumed. Census at the audit (app + components + lib, 1050 files): 107 vh
// units vs 23 dvh, the 76 px chrome room written out 7 times, 37 files with
// a fixed surface that never read an inset, 161 sub-44 CSS heights (desk
// sizes — the coarse rule lifts buttons to --mc-touch). These pins only
// shrink; a new vh, a new magic chrome number, or a new fixed surface that
// ignores the insets is a regression. Reproduce: node scripts/apple-scale-census.mjs
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const c = census();

describe('apple scale census (shrink-only)', () => {
  it('viewport height is dvh, never vh', () => {
    // vh is the large viewport: on iOS Safari a 100vh page is taller than
    // the visible screen and centres under the toolbar. dvh tracks it.
    expect(c.vh).toBe(0);
    // 137 → 132 on 2026-12-12: the old pitch board page (four 100dvh) was
    // deleted when its editor moved into Library § Pitch, and the portfolio's
    // 56dvh hero band went (3.58 D1). A dvh that leaves with its element is
    // not a vh coming back.
    expect(c.dvh).toBeGreaterThanOrEqual(132);
  });

  it('the chrome room is one token, not a magic number repeated', () => {
    // Survivors: the token definition itself and a progress card's min-height.
    expect(c.chromeRoomMagic).toBeLessThanOrEqual(2);
    const globals = read('app/globals.css');
    for (const token of ['--mc-safe-bottom', '--mc-safe-left', '--mc-safe-right', '--mc-dock-gap', '--mc-pill-gap', '--mc-chrome-room', '--mc-chrome-room-landscape', '--mc-touch']) {
      expect(globals).toContain(`${token}:`);
    }
  });

  it('the dock gap token equals the island reserve math', () => {
    // lib/island/scale.ts GAP_BELOW and --mc-dock-gap are the same air under
    // the island, once in JS (the reserve) and once in CSS (the anchor).
    const scale = read('lib/island/scale.ts');
    const gap = Number(scale.match(/const GAP_BELOW = (\d+)/)?.[1]);
    const token = Number(read('app/globals.css').match(/--mc-dock-gap: (\d+)px/)?.[1]);
    expect(token).toBe(gap);
  });

  it('fixed surfaces that ignore the insets only shrink', () => {
    // 37 files at the audit → 24: toasts, confirm/report/shortcuts modals,
    // the command palette, split bar, nav drawer, entity card, Map sheet,
    // mobile sheet and continue card now derive from the insets. What
    // remains is mostly editor modals/menus anchored to a measured rect or
    // a scrim, plus public portfolio veils — filed in backlog 3.69.
    expect(c.fixedWithoutInset.length).toBeLessThanOrEqual(24);
  });

  it('sub-44 CSS heights only shrink (coarse pointers get --mc-touch)', () => {
    expect(c.smallHeights).toBeLessThanOrEqual(161) // 158 at audit + 3 compact-density heights from Run C part 1 (coarse pointers lifted to --mc-touch);
    expect(read('app/globals.css')).toContain('min-height: var(--mc-touch) !important');
  });

  it('breakpoints stay the known set — one scale system, no new rungs', () => {
    // 760 phone / 820 phone-layout / 500 landscape-short are the load-bearing
    // rungs (lib/os/usePhone.ts PHONE_QUERY); the rest are component-local.
    // A new rung needs a reason in the session note, then this list grows.
    expect(Object.keys(c.breakpoints).sort()).toEqual(
      ['1000', '1100', '460', '500', '520', '560', '600', '640', '641', '700', '760', '768', '769', '820', '860', '900', '960'],
    );
  });
});

describe('anchor matrix pins (rest / keyboard / rotation / landscape / split)', () => {
  it('the Map sheet clears the island, the dock gap and the home indicator, and caps at the visible height', () => {
    const map = read('components/island/tool-map.module.css');
    expect(map).toContain('bottom: calc(var(--island-height, 70px) + var(--mc-dock-gap) + var(--mc-safe-bottom) + 12px)');
    expect(map).toContain('max-height: calc(100dvh - var(--mc-safe-top)');
    expect(map).toContain('left: max(12px, var(--mc-safe-left))');
  });

  it('toasts ride above the chrome and the keyboard', () => {
    const toast = read('components/ui/Toast.tsx');
    expect(toast).toContain('var(--mc-chrome-room)');
    expect(toast).toContain('var(--kb, 0px)');
    expect(toast).not.toContain('bottom: 32');
  });

  it('the island and pill anchors derive from the inset tokens', () => {
    expect(read('components/island/island.module.css')).toContain('bottom: calc(var(--mc-dock-gap) + var(--mc-safe-bottom))');
    expect(read('components/mobile/mobile.module.css')).toContain('bottom: calc(var(--mc-pill-gap) + var(--mc-safe-bottom))');
    expect(read('components/split/split-island.module.css')).toContain('bottom: calc(var(--mc-dock-gap) + var(--mc-safe-bottom))');
  });

  it('keyboard state is published once and read by the rooms', () => {
    // PhoneKeyboard publishes --kb/--vvh/data-typing from visualViewport;
    // the Lounge and editor rooms size from --vvh, never 100dvh minus a guess.
    const kb = read('components/phone/PhoneKeyboard.tsx');
    expect(kb).toContain("setProperty('--vvh'");
    expect(kb).toContain("setProperty('--kb'");
    expect(read('app/globals.css')).toContain('height: calc(var(--vvh, 100dvh) - var(--mc-safe-top))');
  });

  it('workspace stays the majority of every form factor', () => {
    for (const f of FORM_FACTORS) {
      expect(workspace(f).pct, f.name).toBeGreaterThan(75);
    }
  });
});
