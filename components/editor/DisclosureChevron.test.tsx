// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DisclosureChevron } from './DisclosureChevron';

afterEach(cleanup);

describe('DisclosureChevron', () => {
  it('points down when open and right when closed, hidden from readers, on the 14 step', () => {
    for (const [open, name] of [[true, 'lucide-chevron-down'], [false, 'lucide-chevron-right']] as const) {
      const svg = render(<DisclosureChevron open={open} />).container.querySelector('svg')!;
      expect(svg.getAttribute('class')).toContain(name);
      expect(svg.getAttribute('width')).toBe('14');
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      cleanup();
    }
  });
});
