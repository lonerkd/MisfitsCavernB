// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { LinePreview } from './editorPageParts';

// Pack 52 S6: the preview page at 360 px. A line with no break in it (an address, a long word) wraps at the page's edge.
describe('LinePreview', () => {
  it('lets a line with no break in it wrap instead of running past the page', () => {
    const line = { id: '0', index: 0, text: 'https://example.com/a/very/long/address/with/no/break/in/it/at/all', type: 'action', confidence: 1 } as never;
    const { container } = render(<LinePreview line={line} index={0} nightModePreview={false} compact />);
    const el = container.querySelector('[data-preview-line]') as HTMLElement;
    expect(el).not.toBeNull();
    expect(el.style.overflowWrap).toBe('anywhere');
    expect(el.style.whiteSpace).toBe('pre-wrap');
  });
});
