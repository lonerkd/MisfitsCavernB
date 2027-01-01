// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ZoneKeyHints } from './ZoneKeyHints';

describe('ZoneKeyHints', () => {
  it('shows nothing while the layer is down, or when the thing has no controls', () => {
    const { baseElement, rerender } = render(<ZoneKeyHints show={false} hints={[{ key: '2', label: 'Open' }]} />);
    expect(baseElement.querySelector('[data-testid="zone-key-hints"]')).toBeNull();
    rerender(<ZoneKeyHints show hints={[]} />);
    expect(baseElement.querySelector('[data-testid="zone-key-hints"]')).toBeNull();
  });
});
