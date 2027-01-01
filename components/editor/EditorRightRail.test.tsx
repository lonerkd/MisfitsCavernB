// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorRightRail } from './EditorRightRail';

// The rail is a pure move of the page's wiring: it takes everything as props and renders the panel switcher inside the error boundary.
describe('EditorRightRail', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorRightRail).toBe('function');
    expect(EditorRightRail.length).toBe(1);
  });
});
