import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it, expect } from 'vitest';

// Every on/off in the suite is the disc (components/ui/DiscSwitch): the owner found pill switches sitting
// beside round ones in the editor's Tools panel and called it — "make em consistently the round ones,
// globally" (Nov 26, 2026). These pins keep the converts converted: the four places that drew their own
// switch (one pill, three hand-copied discs) now draw the Lamp, and the copies stay deleted.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

const sidePanels = read('components/editor/EditorSidePanels.tsx');
const breakdown = read('components/editor/breakdown/BreakdownPanel.tsx');
const phase = read('components/progress/PhasePanel.tsx');
const theme = read('components/ui/ThemePicker.tsx');
const breakdownCss = read('components/breakdown/breakdown.module.css');
const progressCss = read('components/progress/progress.module.css');
const themeCss = read('components/ui/themePicker.module.css');

describe('every switch is the disc', () => {
  it('the four converts draw the Lamp', () => {
    for (const src of [sidePanels, breakdown, phase, theme]) {
      expect(src).toContain("from '@/components/ui/DiscSwitch'");
      expect(src).toContain('<Lamp on={');
    }
  });

  it('the editor’s pill is gone', () => {
    expect(sidePanels).not.toContain('width: 44, height: 28');
    expect(sidePanels).not.toContain('borderRadius: 14, position: \'relative\'');
  });

  it('no tool checkbox survives the disc sweep (Run B)', () => {
    // Census at the sweep: 32 checkbox sites; 31 became discs (compact in
    // dense rows, full-size standalone). The one survivor is the signing
    // consent — a legal agree-to-sign tick, not an on/off state. A new
    // checkbox anywhere else is a regression: use DiscSwitch.
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = join(dir, e.name);
        if (e.isDirectory()) walk(rel);
        else if (e.name.endsWith('.tsx') && !e.name.includes('.test.')) {
          const src = readFileSync(join(process.cwd(), rel), 'utf8');
          if (/<input[^>]*type="checkbox"/.test(src)) found.push(relative(process.cwd(), join(process.cwd(), rel)).replace(/\\/g, '/'));
        }
      }
    };
    walk('app'); walk('components');
    expect(found).toEqual(['app/(public)/sign/[token]/SignClient.tsx']);
  });

  it('ordered states ride the stepped disc, not a select (Run B part 2)', () => {
    // Census at the sweep: 133 selects, 1 stepped disc. 27 ordered-state
    // selects (statuses, severities, levels) and 4 state chip rows became
    // stepped discs: 106 selects, 32 stepped sites. What stays a select is
    // unordered or branching (people, scenes, kinds, licence with two
    // exits, permit with a not-needed branch). The counts may only move
    // one way from here.
    let selects = 0; let stepped = 0;
    const walk = (dir: string) => {
      for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = join(dir, e.name);
        if (e.isDirectory()) walk(rel);
        else if (e.name.endsWith('.tsx') && !e.name.includes('.test.')) {
          const src = readFileSync(join(process.cwd(), rel), 'utf8');
          selects += (src.match(/<select[\s>]/g) ?? []).length;
          stepped += (src.match(/<SteppedDisc[\s>]/g) ?? []).length;
        }
      }
    };
    walk('app'); walk('components');
    expect(selects).toBeLessThanOrEqual(106);
    expect(stepped).toBeGreaterThanOrEqual(32);
  });

  it('pills only filter or choose, in named groups (Run B part 3)', () => {
    // Census at the sweep: 89 chip sites (<Chip> 22, chip-class 67) doing
    // every job. After the pill census: 14 — navigation is TabStrip, filter
    // is one labelled FilterBar, tags are text, actions are verb buttons,
    // and every surviving chip is a filter/choice token in a named group
    // (plus the island's own two). The count may only shrink.
    let chips = 0;
    const walk = (dir: string) => {
      for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = join(dir, e.name);
        if (e.isDirectory()) walk(rel);
        else if (e.name.endsWith('.tsx') && !e.name.includes('.test.')) {
          const src = readFileSync(join(process.cwd(), rel), 'utf8');
          chips += (src.match(/<Chip[\s>]/g) ?? []).length;
          chips += (src.match(/className=\{[^}]*\bchip\b|className="[^"]*\bchip\b/g) ?? []).length;
        }
      }
    };
    walk('app'); walk('components');
    expect(chips).toBeLessThanOrEqual(14);
  });

  it('the hand-copied discs stay deleted', () => {
    expect(breakdown).not.toContain('b.track');
    expect(breakdownCss).not.toContain('.track {');
    expect(phase).not.toContain('switchTrack');
    expect(progressCss).not.toContain('.switchTrack');
    expect(theme).not.toContain('frostTrack');
    expect(themeCss).not.toContain('.frostTrack');
  });
});
