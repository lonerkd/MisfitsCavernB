// @vitest-environment jsdom
import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { FramingDiagram } from './FramingDiagram';
import { SHOT_SIZES } from '@/lib/studio/framing';
import { contrast } from '@/lib/themes/themes';

afterEach(cleanup);

// The owner, 2026-12-11, on Paper: "They don't show on paper" — the frame was
// a literal near-black (#0b0e18) while the figure is drawn in --fg tints,
// which are dark ink on the light themes: dark on dark. Frame and figure
// must stay a token pair (--bg-3 under --fg), in every size and angle.
describe('FramingDiagram theme tokens', () => {
  it.each(SHOT_SIZES.map((s) => s.id))('%s paints only with theme tokens, no literal colours', (id) => {
    const { container } = render(<FramingDiagram size={id} title={`${id} framing`} />);
    const svg = container.querySelector('svg')!;
    for (const el of svg.querySelectorAll('*')) {
      for (const attr of ['fill', 'stroke', 'stop-color']) {
        const v = el.getAttribute(attr);
        if (!v || v === 'none' || v.startsWith('url(')) continue;
        expect(v, `${id} ${el.tagName} ${attr}`).toContain('var(--');
        expect(v, `${id} ${el.tagName} ${attr}`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i);
      }
    }
    // The frame itself is the theme surface the figure's ink is tuned for.
    expect(svg.querySelector('rect')!.getAttribute('fill')).toBe('var(--bg-3)');
  });

  it('OTS foreground separates from the frame by tint, not by a light surface', () => {
    const { container } = render(<FramingDiagram size="OTS" title="Over the shoulder framing" />);
    const fills = [...container.querySelectorAll('ellipse, circle')].map((el) => el.getAttribute('fill'));
    expect(fills).toContain('color-mix(in srgb, var(--fg) 22%, var(--bg-3))');
  });

  it('the storyboard frame behind the diagram is the same token, and its arrows are status tokens', () => {
    const css = readFileSync(join(__dirname, 'shots.module.css'), 'utf8');
    expect(css).toMatch(/\.frame \{[^}]*background: var\(--bg-3\)/);
    expect(css).toMatch(/\.arrow line[^{]*\{ stroke: var\(--warn\)/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('the token pair reads in both modes', () => {
  const globals = readFileSync(join(__dirname, '..', '..', '..', 'app', 'globals.css'), 'utf8');
  const block = (id: string) => globals.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`))![1];
  const token = (body: string, name: string) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim() ?? null;
  const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  // Flatten an --fg tint at alpha over the frame colour, as the eye sees it.
  const flatten = (rgb: string, alpha: number, over: string) => {
    const [r, g, b] = rgb.split(',').map((n) => +n.trim());
    const n = parseInt(over.slice(1), 16);
    return '#' + [r * alpha + ((n >> 16) & 255) * (1 - alpha), g * alpha + ((n >> 8) & 255) * (1 - alpha), b * alpha + (n & 255) * (1 - alpha)].map(hex2).join('');
  };

  // Paper (light) and Misfit (the dark default) are the two halves of System;
  // the light siblings share Paper's status tokens, the dark ones the root's.
  it.each(['paper', 'editorial', 'lagoon', 'misfit', 'default'])('%s: figure, insert and ground read on the frame', (id) => {
    const b = block(id);
    const frame = token(b, '--bg-3')!;
    const fgRgb = token(b, '--fg-rgb')!;
    // Figure outline (0.75) and head (0.85) are the silhouette's edge.
    expect(contrast(flatten(fgRgb, 0.75, frame), frame), `${id} figure outline`).toBeGreaterThanOrEqual(3);
    expect(contrast(flatten(fgRgb, 0.42, frame), frame), `${id} figure fill`).toBeGreaterThanOrEqual(1.8);
    // Insert + FrameMarks arrows ride --warn (deepened on light themes in
    // the block, the root value on dark ones).
    const warn = token(b, '--warn') ?? token(globals.slice(0, globals.indexOf('[data-theme')), '--warn')!;
    expect(contrast(warn, frame), `${id} warn`).toBeGreaterThanOrEqual(3);
  });
});
