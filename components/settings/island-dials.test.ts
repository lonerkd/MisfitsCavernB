import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// Every island dial in Settings › Island traced to working logic (owner,
// Dec 12–13): a switch that does not do what its label says is lying UI.
const page = readFileSync(join(process.cwd(), 'app', '(suite)', 'settings', 'page.tsx'), 'utf8');
const taskbar = readFileSync(join(process.cwd(), 'components', 'shell', 'EcosystemTaskbar.tsx'), 'utf8');
const css = readFileSync(join(process.cwd(), 'components', 'island', 'island.module.css'), 'utf8');

describe('settings sections, search and House defaults', () => {
  it('the island has its own section, with the keymap in it', () => {
    expect(page).toContain('title="Island"');
    const island = page.slice(page.indexOf('title="Island"'), page.indexOf('title="Notifications"'));
    expect(island).toContain('label="Island size"');
    expect(island).toContain('<KeymapSettings />');
    expect(island).not.toContain('Island: ${label}');
  });
  it('search stands at the top with the section names, and filters rows', () => {
    expect(page).toContain('aria-label="Search settings"');
    expect(page).toContain('aria-label="Settings sections"');
    expect(page).toContain('Nothing in settings matches');
    expect(page.indexOf('aria-label="Search settings"')).toBeLessThan(page.indexOf('title="Account"'));
  });
  it('House defaults is a whole-card button above the sections, and resets everything it names', () => {
    expect(page.indexOf('onClick={resetHouseDefaults}')).toBeGreaterThan(-1);
    expect(page.indexOf('onClick={resetHouseDefaults}')).toBeLessThan(page.indexOf('title="Account"'));
    expect(page).toContain('setSplitBtnPref(clearSplitButtonPref())');
    expect(page).toContain('writeIslandPrefs({ ...DEFAULT_ISLAND_PREFS })');
    expect(page).toContain('setCursorPref(true)'); // the cursor master switch is house-on too
    // Searching "house" finds the card — and must not also claim nothing matches.
    expect(page).toContain("visibleSections.size === 0 && !matchesQuery(query, 'House defaults'");
  });
});

describe('every island dial works', () => {
  it('near-lean gates the pointer listener and the swell', () => {
    expect(page).toContain('label="Lean in when close"');
    expect(taskbar).toContain('if (noDock || !statePrefs.near)');
    expect(taskbar).toContain('near && statePrefs.near');
  });
  it('deck trigger: hover opens, rest waits, press leaves it to a press', () => {
    expect(page).toContain('label="Deck opens"');
    expect(taskbar).toContain("statePrefs.trigger === 'click'");
    expect(taskbar).toContain("statePrefs.trigger === 'intent'");
    // Rest means rest: pointer movement re-arms the intent wait.
    expect(taskbar).toContain('Rest means rest');
  });
  it('the hints row answers to its switch', () => {
    expect(page).toContain('label="Caps Lock hints"');
    expect(taskbar).toContain("keys && statePrefs.hints");
  });
  it('typing has one control on the page: the dial, not a second switch', () => {
    const island = page.slice(page.indexOf('title="Island"'), page.indexOf('title="Notifications"'));
    expect(island).not.toContain('Dot while typing');
    expect(island).toContain('label="While typing"');
    // The hold means nothing while the dial is at Stay, so it says so instead of turning in vain.
    expect(island).toContain("disabled={islandStates.dot === 'stay'}");
  });
  it('typing behaviour and dot hold reach the dot', () => {
    expect(page).toContain('label="While typing"');
    expect(page).toContain('label="Dot holds"');
    expect(taskbar).toContain('data-dot={statePrefs.dot}');
    expect(taskbar).toContain('dotIdleMs({ dotIdle: statePrefs.dotIdle })');
    expect(css).toContain("[data-dot='slim'] .handle");
  });
});
