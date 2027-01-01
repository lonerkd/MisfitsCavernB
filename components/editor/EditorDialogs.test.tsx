// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorDialogs } from './EditorDialogs';

// A pure move of the page's wiring: it takes the page state as props.
describe('EditorDialogs', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorDialogs).toBe('function');
    expect(EditorDialogs.length).toBe(1);
  });
});
