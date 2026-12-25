import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Rainbow turns its hue all the time, so a scan of one moment proves nothing: every hue is measured here.
const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');

type RGB = [number, number, number];
const hsl = (h: number, s: number, l: number): RGB => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [f(0), f(8), f(4)];
};
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const hex = (name: string): RGB => {
  const block = css.slice(css.indexOf('[data-theme="rainbow"] {'));
  const v = new RegExp(`${name}: #([0-9a-f]{6})`).exec(block)![1];
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as RGB;
};

describe('Rainbow reads at every hue', () => {
  for (const token of ['--accent', '--secondary', '--studio-color', '--jobs-color']) {
    it(`${token} is at least 4.5:1 on every solid surface, and --on-accent on it`, () => {
      const m = new RegExp(`${token}: hsl\\((?:var\\(--mc-hue\\)|calc\\(var\\(--mc-hue\\) \\+ \\d+\\)) (\\d+)% (\\d+)%\\)`).exec(css);
      expect(m).not.toBeNull();
      const [s, l] = [Number(m![1]) / 100, Number(m![2]) / 100];
      const surfaces = ['--bg', '--bg-2', '--bg-3', '--bg-4', '--on-accent'].map(hex);
      let worst = Infinity;
      for (let h = 0; h < 360; h++) for (const on of surfaces) worst = Math.min(worst, contrast(hsl(h, s, l), on));
      expect(worst).toBeGreaterThanOrEqual(4.5);
    });
  }

  // A chosen chip or badge writes a colour on a tint of itself.
  for (const token of ['--accent', '--secondary', '--studio-color', '--jobs-color']) {
    it(`${token} is at least 4.5:1 on its own tint over every solid surface`, () => {
      const m = new RegExp(`${token}: hsl\\((?:var\\(--mc-hue\\)|calc\\(var\\(--mc-hue\\) \\+ \\d+\\)) (\\d+)% (\\d+)%\\)`).exec(css)!;
      const dim = Number(/--accent-dim: hsl\(var\(--mc-hue\) \d+% \d+% \/ ([0-9.]+)\)/.exec(css)![1]);
      let worst = Infinity;
      for (let h = 0; h < 360; h++) {
        const c = hsl(h, Number(m[1]) / 100, Number(m[2]) / 100);
        for (const under of ['--bg', '--bg-2', '--bg-3', '--bg-4'].map(hex)) {
          const tint = c.map((v, i) => v * dim + under[i] * (1 - dim)) as RGB;
          worst = Math.min(worst, contrast(c, tint));
        }
      }
      expect(worst).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('rainbow motion cost', () => {
  it('turns the hue in steps, not continuously: a continuous turn re-styled the whole tree every frame', () => {
    const turn = css.match(/\[data-theme="rainbow"\]\s*\{\s*animation:\s*mc-hue-turn\s+([^;]+);/)?.[1] ?? '';
    expect(turn).toMatch(/steps\(\d+\)/);
    expect(turn).not.toMatch(/linear/);
  });
});
