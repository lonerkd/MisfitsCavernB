import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// Dec 12, 2026, the owner's island + Map shots: the Map wider than the
// screen with columns guillotined at both edges, its W badge cropped over
// the icon, a phone Map showing three columns over dead space, the music
// pill floating mid-screen with a Map remnant stuck above it, panels
// overlapping each other, and the Caps Lock switch not switching the keys
// off. These pins keep each root cause fixed.
const taskbar = readFileSync(join(process.cwd(), 'components', 'shell', 'EcosystemTaskbar.tsx'), 'utf8');
const islandCss = readFileSync(join(process.cwd(), 'components', 'island', 'island.module.css'), 'utf8');
const mapCss = readFileSync(join(process.cwd(), 'components', 'island', 'tool-map.module.css'), 'utf8');

describe('the Map fits the screen it opens on', () => {
  it('takes the pointer back from the dock it sits in, so a click on a cell is not the page under it', () => {
    expect(islandCss).toMatch(/\.dock \{[^}]*pointer-events: none;/);
    expect(mapCss).toMatch(/\.map \{[^}]*pointer-events: auto;/);
  });

  it('centres by margins, not a transform framer-motion overwrites', () => {
    expect(mapCss).not.toMatch(/^\s*transform: translateX/m);
    expect(mapCss).toContain('margin-inline: auto;');
    expect(mapCss).toContain('width: min(1180px, calc(100vw - 24px');
  });

  it('all ten columns share the width; none scroll off behind a hidden bar', () => {
    expect(mapCss).toContain('grid-template-columns: repeat(10, minmax(0, 1fr));');
    expect(mapCss).toContain('grid-template-columns: repeat(5, minmax(0, 1fr));');
    expect(mapCss).not.toMatch(/\.columns \{[^}]*overflow-x: auto/);
  });

  it('a phone folds to two columns with one-row recents and loadout', () => {
    expect(mapCss).toContain(".map[data-compact='true'] .columns { grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(mapCss).toContain(".map[data-compact='true'] .head, .map[data-compact='true'] .loadout { flex-wrap: nowrap; overflow-x: auto;");
  });
});

describe('the Caps Lock switch switches the keys', () => {
  it('the deck handler and the key badges both check the preference', () => {
    expect(taskbar).toContain('!statePrefs.caps || !(latchRef.current || peekRef.current || (keymap.capsLock && capsLockOn(kbActiveRef.current, e)))');
    expect(taskbar).toContain('const keys = deck && layerOn && !capsDismissed && statePrefs.caps;');
  });

  it('running things off leaks no label, tone or pulse onto deck or dot', () => {
    expect(taskbar).toContain('const activity = statePrefs.activity ? activities[shownIndex] ?? null : null;');
  });
});

describe('a new place puts the island away', () => {
  it('keys on the path and the query together, so Back, a search pick and a Studio tab let go of the selection', () => {
    expect(taskbar).toContain('const place = `${pathname}?${search}`;');
    expect(taskbar).toMatch(/clearPin\(\);[\s\S]{0,400}\}, \[place, clearPin\]\);/);
    expect(taskbar).toContain('useOnChange(place, () => { setProjectsOpen(false);');
  });
});

describe('the typing dot', () => {
  it('hears input and composition, holds through a pause, lets go on blur', () => {
    // Never in the capture phase: a state change there is flushed before React reads the field, and typed text was lost.
    expect(taskbar).toContain("window.addEventListener('input', onInput);");
    expect(taskbar).toContain("window.addEventListener('compositionstart', onInput, true);");
    expect(taskbar).toContain("window.addEventListener('focusout', onFocusOut, true);");
    expect(taskbar).toContain('dotIdleMs({ dotIdle: statePrefs.dotIdle })'); // the hold is a dial now; 6s is the house default
  });

  it('is a true dot, and breathes when something waits behind it', () => {
    expect(islandCss).toContain(".island[data-mode='dot'] .handle { height: calc(18px * var(--island-scale));");
    expect(islandCss).toContain(".island[data-mode='dot'][data-waiting='true'] .dot { animation: islandPulse");
    expect(islandCss).toContain(".island[data-mode='dot'] .captureBtn { width: calc(40px * var(--island-scale)); height: auto;");
  });
});

describe('anchoring and dismissal', () => {
  it('the dock owns the position; no entrance transform can stick mid-screen', () => {
    expect(islandCss).toContain('top: auto; bottom: calc(var(--mc-dock-gap)');
    expect(taskbar).not.toContain('initial={{ y: 80');
  });

  it('the Map is one popover among the others and leaves with the island', () => {
    expect(taskbar).toContain("useIslandPopover<HTMLDivElement>('map', mapOpen");
    // The Map counts as engaged, so the deck never rests under its sheet (the remnant).
    expect(taskbar).toContain('pinned || projectsOpen || mapOpen');
  });

  it('the owner’s deck order: Home, project, search, then the Map and Split, then the apps', () => {
    const home = taskbar.indexOf('renderSuiteApp(SUITE_APPS[0])');
    const projects = taskbar.indexOf('ref={projectsRoot}');
    const search = taskbar.indexOf('data-tip="Search');
    const map = taskbar.indexOf('data-tip="Tool map');
    const split = taskbar.indexOf('data-tip="Split screen');
    const apps = taskbar.indexOf('mc-app-strip');
    expect(home).toBeGreaterThan(-1);
    expect(home).toBeLessThan(projects);
    expect(projects).toBeLessThan(search);
    expect(search).toBeLessThan(map);
    expect(map).toBeLessThan(split);
    expect(split).toBeLessThan(apps);
  });

  it('the Map button takes the island row size, badge inside it', () => {
    expect(taskbar).toContain('className={`${s.btn} ${s.mapBtn}`} aria-label="Tool map');
    expect(islandCss).toContain('.nav .mapBtn { width: calc(46px * var(--island-scale));');
    expect(islandCss).toContain('.btn .key { position: absolute; top: 2px; right: 2px;');
  });
});
