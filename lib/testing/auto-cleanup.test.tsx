// @vitest-environment jsdom
import React, { useEffect } from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

// vitest.setup.ts unmounts what a test rendered, so a timer or effect a component left behind stops with the test, not after jsdom is gone.
let cleanedUp = false;
function Probe() {
  useEffect(() => () => { cleanedUp = true; }, []);
  return <p>probe</p>;
}

describe('the setup unmounts after every test', () => {
  it('renders and does not clean up by itself', () => {
    render(<Probe />);
    expect(document.body.textContent).toContain('probe');
    expect(cleanedUp).toBe(false);
  });
  it('finds the page empty and the first test’s effect cleaned up', () => {
    expect(document.body.textContent).not.toContain('probe');
    expect(cleanedUp).toBe(true);
  });
});
