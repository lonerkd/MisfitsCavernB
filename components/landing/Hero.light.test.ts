import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// 3.58 D3: the landing's glow is the shared AmbientLight (a layer past every edge), not boxes that end inside the hero.
describe('landing hero light', () => {
  const src = readFileSync(new URL('./Hero.tsx', import.meta.url), 'utf8');
  it('uses AmbientLight and paints no glow box of its own', () => {
    expect(src).toContain("from '@/components/ui/AmbientLight'");
    expect(src).toContain('<AmbientLight');
    expect(src).not.toMatch(/radial-gradient/);
    expect(src).not.toContain('orb-breathe');
  });
});
