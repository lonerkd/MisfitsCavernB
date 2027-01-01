// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorFindBar } from './EditorFindBar';

// A pure move of the page's wiring: it takes the page state as props.
describe('EditorFindBar', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorFindBar).toBe('function');
    expect(EditorFindBar.length).toBe(1);
  });
});
