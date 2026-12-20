// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { StageDot } from './StageDot';

afterEach(cleanup);

describe('StageDot', () => {
  it('shows the count, explains it on hover, and says it whole to a screen reader', () => {
    const { container } = render(<StageDot label="Pre-production" done={3} total={12} />);
    expect(container.textContent).toContain('3/12');
    expect(container.firstElementChild?.getAttribute('title')).toBe('Current stage Pre-production: 3 of 12 steps done');
    expect(screen.getByText('Current stage Pre-production: 3 of 12 steps done').className).toContain('sr-only');
    expect(container.querySelector('[aria-hidden]')?.textContent).toBe('● 3/12');
  });
});
