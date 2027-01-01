// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorLeftNavWired } from './EditorLeftNavWired';

// A pure move of the page's wiring: it takes the page state as props.
describe('EditorLeftNavWired', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorLeftNavWired).toBe('function');
    expect(EditorLeftNavWired.length).toBe(1);
  });
});
