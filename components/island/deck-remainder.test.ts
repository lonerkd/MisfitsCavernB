import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// Island remainder (owner, Dec 12–13): panels overlapping/clipped, a music panel
// floating on as a remnant, indicator dots clipped in the curved corners, deck
// cutoff on short screens. Each pin names the root it keeps fixed.
const css = readFileSync(join(process.cwd(), 'components', 'island', 'island.module.css'), 'utf8');
const taskbar = readFileSync(join(process.cwd(), 'components', 'shell', 'EcosystemTaskbar.tsx'), 'utf8');
const bell = readFileSync(join(process.cwd(), 'components', 'shell', 'NotificationBell.tsx'), 'utf8');
const audio = readFileSync(join(process.cwd(), 'components', 'shell', 'GlobalAudioWidget.tsx'), 'utf8');

describe('the deck switches first', () => {
  it('apps, Map and project stand before search/split/undo and the personal cluster', () => {
    const order = ['Suite apps (Caps Lock', 'Tool map (Caps Lock', 'Switch project', 'Search (Caps Lock', 'Split screen (Control', '<NotificationBell />', '<GlobalAudioWidget />', "name: 'Settings'"];
    const at = order.map((s) => taskbar.indexOf(s));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe('panels anchor, never float or remnant', () => {
  it('every panel takes the screen-spanning sheet where the strip scrolls (900px and under)', () => {
    for (const src of [taskbar, bell, audio]) expect(src).toContain("useMediaQuery('(max-width: 900px)')");
  });
  it('the Map counts as engaged, so the deck never rests under its sheet', () => {
    expect(taskbar).toContain('pinned || projectsOpen || mapOpen');
    expect(taskbar).not.toContain("closest('[data-tool-map]')");
  });
  it('held follows the buttons\u2019 aria-expanded, so closing the last panel lets the deck rest', () => {
    expect(taskbar).toContain('MutationObserver');
    expect(taskbar).toContain("attributeFilter: ['aria-expanded']");
  });
  it('a route change and the island\u2019s own close put every panel away', () => {
    expect(taskbar).toContain('closeIslandPopovers(); });');
    expect(audio).toContain('useOnChange(pathname, () => setExpanded(false))');
  });
  it('the switches tell the truth: live off stills the dot, Caps off stills the Ctrl/Alt layers', () => {
    expect(taskbar).toContain("(statePrefs.live && !!transient)");
    expect(taskbar).toContain('if (noDock || !statePrefs.caps || isEditable(e.target)');
  });
});

describe('dots and badges clear the curved corners, and scale with the island', () => {
  it('the pinned ring fits inside the deck handle at any island size', () => {
    expect(css).toContain("padding: 0 10px 0 calc(12px * var(--island-scale))");
    expect(css).toContain('inset: -4px');
  });
  it('pips, key badges, Capture and the bell badge follow --island-scale', () => {
    expect(css).toContain('.pip { position: absolute; top: calc(8px * var(--island-scale))');
    expect(css).toContain('min-width: calc(17px * var(--island-scale))');
    expect(css).toContain('width: calc(48px * var(--island-scale))');
    expect(css).toContain('.dock .bell [data-badge] { transform: scale(var(--island-scale))');
    expect(bell).toContain('data-badge');
  });
});

describe('nothing is cut off', () => {
  it('name pills hide where the sideways scroller would clip them', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 900px)'));
    expect(narrow).toContain('.dock .slot[data-tip]::after { display: none; }');
    expect(css).toContain('scroll-padding-inline: 16px');
  });
  it('the open deck\u2019s controls scroll inside the card on short screens', () => {
    expect(css).toContain(".dock[data-compact='true'] .island[data-deck='true'] .inline { max-height: 38dvh;");
    expect(css).toContain(".dock .island[data-deck='true'] .inline { max-height: 38dvh;");
  });
  it('the face shrinks before it pushes Capture or the activity controls off the row', () => {
    expect(css).toMatch(/\.title \{[^}]*min-width: 0;/);
    expect(css).toContain('.activityControls { display: inline-flex; align-items: center; gap: 6px; padding: 0 12px 0 0; flex: none; }');
  });
});
