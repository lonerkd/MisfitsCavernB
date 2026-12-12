// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { ModuleTile } from './ModuleTile';

global.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} } as never;

// Owner Dec 12: "the ui around this on hover is buggy". Cause: tile colours
// arrive as var(--token), and hex-alpha suffixes (var(--accent)30) are invalid
// CSS, so hover border/glow/shadow declarations dropped — jitter + snap.
describe('ModuleTile hover', () => {
  it('no hex-alpha suffix is appended to a colour prop in landing tiles', () => {
    for (const f of ['components/landing/ModuleTile.tsx', 'components/landing/Pipeline.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src).not.toMatch(/\$\{(?:stage\.)?color\}[0-9a-f]{2}\b/);
      expect(src).not.toMatch(/color \+ '[0-9a-f]{2}'/);
    }
  });

  it('box-shadow transitions instead of snapping', () => {
    const { container } = render(
      <ModuleTile title="Studio" tag="Asset Hub" color="var(--studio-color)" href="/studio" preview={<div />} />,
    );
    const card = container.querySelector('a > div') as HTMLElement;
    expect(card.style.transition).toContain('box-shadow');
  });
});
