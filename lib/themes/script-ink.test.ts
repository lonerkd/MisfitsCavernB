import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { THEMES, contrast } from './themes';
import { TYPE_COLORS } from '@/components/editor/editorConstants';

// The Write view's ink (owner, Dec 12 2026: the editor's colours looked terrible — one fixed orange for every speaker on
// every theme, and action dimmed to grey). The ink is built from each theme's own tokens; this pins that it reads.
const css = readFileSync(join(__dirname, '..', '..', 'app', 'globals.css'), 'utf8');
const block = (id: string) => css.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? '';
const token = (body: string, name: string) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim() ?? null;
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** color-mix(in srgb, a p%, b): per channel, in gamma-encoded sRGB. */
const mix = (a: string, p: number, b: string) => hex(rgb(a).map((v, i) => v * p + rgb(b)[i] * (1 - p)));
const flatten = (rgba: string, over: string) => {
  const m = rgba.match(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/)!;
  const a = +m[4];
  return hex([+m[1], +m[2], +m[3]].map((v, i) => v * a + rgb(over)[i] * (1 - a)));
};

describe('the script ink in Write', () => {
  it('is theme tokens, never a fixed colour', () => {
    for (const [type, value] of Object.entries(TYPE_COLORS)) expect(value, type).toMatch(/^var\(--script-/);
    expect(TYPE_COLORS.action).toBe(TYPE_COLORS.dialogue); // action is the script, not a dimmed aside
  });

  it('defines the cue as the accent mixed into the strongest ink', () => {
    expect(css).toMatch(/--script-cue: color-mix\(in srgb, var\(--accent\) 55%, var\(--fg-strong\)\);/);
  });

  it.each(THEMES.map((t) => [t.id] as const))('%s: cue, heading, ink and aside read at 4.5:1 on --bg', (id) => {
    const b = block(id);
    const bg = token(b, '--bg')!;
    const accent = token(b, '--accent')!;
    const strong = token(b, '--fg-strong')!;
    expect(contrast(mix(accent, 0.55, strong), bg), `${id} cue`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(strong, bg), `${id} heading`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(b, '--fg')!, bg), `${id} ink`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(flatten(token(b, '--fg-muted')!, bg), bg), `${id} aside`).toBeGreaterThanOrEqual(4.5);
  });
});
